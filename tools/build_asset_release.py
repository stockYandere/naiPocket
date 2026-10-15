#!/usr/bin/env python3
"""Build and sign an asset-only NAI Pocket update from the last release APK."""

from __future__ import annotations

import argparse
import base64
import hashlib
import io
import struct
import zipfile
import zlib
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives.serialization import pkcs12, pkcs7


APK_SIG_BLOCK_MAGIC = b"APK Sig Block 42"
APK_SIGNATURE_SCHEME_V2_BLOCK_ID = 0x7109871A
RSA_PKCS1_V1_5_WITH_SHA256_ID = 0x0103
EOCD_SIGNATURE = b"PK\x05\x06"
MAX_APK_CHUNK_SIZE = 1024 * 1024


def uint32(value: int) -> bytes:
    return struct.pack("<I", value)


def length_prefixed(value: bytes) -> bytes:
    return uint32(len(value)) + value


def read_length_prefixed(value: bytes, offset: int = 0) -> tuple[bytes, int]:
    if offset + 4 > len(value):
        raise ValueError("length-prefixed field is truncated")
    size = struct.unpack_from("<I", value, offset)[0]
    start = offset + 4
    end = start + size
    if end > len(value):
        raise ValueError("length-prefixed field exceeds its container")
    return value[start:end], end


def decode_utf16_length(data: bytes, offset: int) -> tuple[int, int]:
    first = struct.unpack_from("<H", data, offset)[0]
    if first & 0x8000:
        second = struct.unpack_from("<H", data, offset + 2)[0]
        return ((first & 0x7FFF) << 16) | second, 4
    return first, 2


def parse_string_pool(data: bytes, offset: int) -> tuple[list[str], list[int], int, int]:
    chunk_type, header_size, chunk_size = struct.unpack_from("<HHI", data, offset)
    if chunk_type != 0x0001:
        raise ValueError("AndroidManifest.xml string pool is missing")
    string_count, _, flags, strings_start, _ = struct.unpack_from("<IIIII", data, offset + 8)
    if flags & 0x100:
        raise ValueError("UTF-8 AndroidManifest.xml string pools are not supported")
    strings: list[str] = []
    positions: list[int] = []
    for index in range(string_count):
        relative = struct.unpack_from("<I", data, offset + header_size + index * 4)[0]
        string_offset = offset + strings_start + relative
        length, prefix_size = decode_utf16_length(data, string_offset)
        text_offset = string_offset + prefix_size
        strings.append(data[text_offset:text_offset + length * 2].decode("utf-16le"))
        positions.append(text_offset)
    return strings, positions, chunk_size, offset


def patch_manifest(data: bytes, version_code: int, old_name: str, new_name: str) -> bytes:
    output = bytearray(data)
    xml_type, xml_header_size, xml_size = struct.unpack_from("<HHI", output, 0)
    if xml_type != 0x0003 or xml_size != len(output):
        raise ValueError("unexpected AndroidManifest.xml binary XML header")
    strings, positions, pool_size, pool_offset = parse_string_pool(output, xml_header_size)
    try:
        old_index = strings.index(old_name)
    except ValueError as error:
        raise ValueError(f"manifest version name {old_name!r} was not found") from error
    if len(old_name.encode("utf-16le")) != len(new_name.encode("utf-16le")):
        raise ValueError("asset-only build requires an equal-length version name")
    name_bytes = new_name.encode("utf-16le")
    output[positions[old_index]:positions[old_index] + len(name_bytes)] = name_bytes

    version_code_patched = False
    offset = pool_offset + pool_size
    while offset < len(output):
        chunk_type, _, chunk_size = struct.unpack_from("<HHI", output, offset)
        if chunk_size < 8:
            raise ValueError("invalid AndroidManifest.xml chunk size")
        if chunk_type == 0x0102:
            _, element_name, attribute_start, attribute_size, attribute_count, _, _, _ = struct.unpack_from(
                "<IIHHHHHH", output, offset + 16
            )
            if strings[element_name] == "manifest":
                attributes_offset = offset + 16 + attribute_start
                for index in range(attribute_count):
                    attribute_offset = attributes_offset + index * attribute_size
                    _, name_index, _, _, _, data_type, _ = struct.unpack_from(
                        "<IIIHBBI", output, attribute_offset
                    )
                    if strings[name_index] == "versionCode" and data_type == 0x10:
                        struct.pack_into("<I", output, attribute_offset + 16, version_code)
                        version_code_patched = True
        offset += chunk_size
    if not version_code_patched:
        raise ValueError("manifest versionCode attribute was not found")
    return bytes(output)


def patch_dex_entry_url(data: bytes, old_url: str, new_url: str) -> bytes:
    """Replace a same-length WebView entry URL and repair the DEX header."""
    old_bytes = old_url.encode("ascii")
    new_bytes = new_url.encode("ascii")
    if len(old_bytes) != len(new_bytes):
        raise ValueError("DEX entry URL replacement must keep the same byte length")
    occurrences = data.count(old_bytes)
    if occurrences != 1:
        raise ValueError(f"expected one DEX entry URL, found {occurrences}")
    output = bytearray(data.replace(old_bytes, new_bytes, 1))
    output[12:32] = hashlib.sha1(output[32:]).digest()
    struct.pack_into("<I", output, 8, zlib.adler32(output[12:]) & 0xFFFFFFFF)
    return bytes(output)


def inspect_manifest(data: bytes) -> tuple[int, str]:
    xml_header_size = struct.unpack_from("<H", data, 2)[0]
    strings, _, pool_size, pool_offset = parse_string_pool(data, xml_header_size)
    offset = pool_offset + pool_size
    while offset < len(data):
        chunk_type, _, chunk_size = struct.unpack_from("<HHI", data, offset)
        if chunk_type == 0x0102:
            _, element_name, attribute_start, attribute_size, attribute_count, _, _, _ = struct.unpack_from(
                "<IIHHHHHH", data, offset + 16
            )
            if strings[element_name] == "manifest":
                version_code = None
                version_name = None
                attributes_offset = offset + 16 + attribute_start
                for index in range(attribute_count):
                    attribute_offset = attributes_offset + index * attribute_size
                    _, name_index, raw_value, _, _, data_type, typed_data = struct.unpack_from(
                        "<IIIHBBI", data, attribute_offset
                    )
                    name = strings[name_index]
                    if name == "versionCode" and data_type == 0x10:
                        version_code = typed_data
                    if name == "versionName":
                        string_index = raw_value if raw_value != 0xFFFFFFFF else typed_data
                        version_name = strings[string_index]
                if version_code is None or version_name is None:
                    break
                return version_code, version_name
        offset += chunk_size
    raise ValueError("could not inspect manifest version")


def manifest_section(name: str, digest: bytes) -> bytes:
    return (
        f"Name: {name}\r\n"
        f"SHA-256-Digest: {base64.b64encode(digest).decode('ascii')}\r\n"
        "\r\n"
    ).encode("utf-8")


def make_v1_signature_files(payloads: list[tuple[str, bytes]], key, certificate: x509.Certificate) -> dict[str, bytes]:
    sections = [manifest_section(name, hashlib.sha256(data).digest()) for name, data in payloads]
    manifest = b"Manifest-Version: 1.0\r\nCreated-By: 1.0 (Android)\r\n\r\n" + b"".join(sections)
    signature_sections = []
    for (name, _), section in zip(payloads, sections):
        signature_sections.append(manifest_section(name, hashlib.sha256(section).digest()))
    signature_file = (
        b"Signature-Version: 1.0\r\n"
        b"Created-By: 1.0 (Android)\r\n"
        b"X-Android-APK-Signed: 2\r\n"
        b"SHA-256-Digest-Manifest: "
        + base64.b64encode(hashlib.sha256(manifest).digest())
        + b"\r\n\r\n"
        + b"".join(signature_sections)
    )
    signature_block = (
        pkcs7.PKCS7SignatureBuilder()
        .set_data(signature_file)
        .add_signer(certificate, key, hashes.SHA256())
        .sign(
            serialization.Encoding.DER,
            [pkcs7.PKCS7Options.DetachedSignature, pkcs7.PKCS7Options.Binary],
        )
    )
    return {
        "META-INF/MANIFEST.MF": manifest,
        "META-INF/NAIPOCKET.SF": signature_file,
        "META-INF/NAIPOCKET.RSA": signature_block,
    }


def write_aligned_entry(archive: zipfile.ZipFile, name: str, data: bytes, compress_type: int) -> None:
    info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
    info.compress_type = compress_type
    info.create_system = 0
    info.external_attr = 0
    if compress_type == zipfile.ZIP_STORED:
        current_offset = archive.fp.tell()
        base_data_offset = current_offset + 30 + len(name.encode("utf-8")) + 4
        padding_size = (-base_data_offset) % 4
        info.extra = struct.pack("<HH", 0xCAFE, padding_size) + (b"\x00" * padding_size)
    archive.writestr(info, data)


def find_eocd(apk: bytes) -> int:
    minimum = max(0, len(apk) - 65557)
    offset = apk.rfind(EOCD_SIGNATURE, minimum)
    if offset < 0:
        raise ValueError("ZIP end-of-central-directory record was not found")
    return offset


def chunked_apk_digest(sections: list[bytes]) -> bytes:
    chunk_digests = []
    for section in sections:
        for offset in range(0, len(section), MAX_APK_CHUNK_SIZE):
            chunk = section[offset:offset + MAX_APK_CHUNK_SIZE]
            chunk_digests.append(hashlib.sha256(b"\xA5" + uint32(len(chunk)) + chunk).digest())
    return hashlib.sha256(b"\x5A" + uint32(len(chunk_digests)) + b"".join(chunk_digests)).digest()


def split_unsigned_apk(apk: bytes) -> tuple[bytes, bytes, bytes]:
    eocd_offset = find_eocd(apk)
    central_directory_offset = struct.unpack_from("<I", apk, eocd_offset + 16)[0]
    central_directory_size = struct.unpack_from("<I", apk, eocd_offset + 12)[0]
    if central_directory_offset + central_directory_size != eocd_offset:
        raise ValueError("unexpected ZIP central directory layout")
    return apk[:central_directory_offset], apk[central_directory_offset:eocd_offset], apk[eocd_offset:]


def make_v2_signing_block(unsigned_apk: bytes, key, certificate: x509.Certificate) -> bytes:
    before_central_directory, central_directory, eocd = split_unsigned_apk(unsigned_apk)
    content_digest = chunked_apk_digest([before_central_directory, central_directory, eocd])
    digest_record = uint32(RSA_PKCS1_V1_5_WITH_SHA256_ID) + length_prefixed(content_digest)
    digests = length_prefixed(length_prefixed(digest_record))
    certificate_der = certificate.public_bytes(serialization.Encoding.DER)
    certificates = length_prefixed(length_prefixed(certificate_der))
    additional_attributes = length_prefixed(b"")
    signed_data = digests + certificates + additional_attributes
    signature = key.sign(signed_data, padding.PKCS1v15(), hashes.SHA256())
    signature_record = uint32(RSA_PKCS1_V1_5_WITH_SHA256_ID) + length_prefixed(signature)
    signatures = length_prefixed(length_prefixed(signature_record))
    public_key = length_prefixed(
        certificate.public_key().public_bytes(
            serialization.Encoding.DER,
            serialization.PublicFormat.SubjectPublicKeyInfo,
        )
    )
    signer = length_prefixed(signed_data) + signatures + public_key
    v2_value = length_prefixed(length_prefixed(signer))
    pair = struct.pack("<Q", len(v2_value) + 4) + uint32(APK_SIGNATURE_SCHEME_V2_BLOCK_ID) + v2_value
    block_size = len(pair) + 8 + len(APK_SIG_BLOCK_MAGIC)
    return struct.pack("<Q", block_size) + pair + struct.pack("<Q", block_size) + APK_SIG_BLOCK_MAGIC


def add_v2_signature(unsigned_apk: bytes, key, certificate: x509.Certificate) -> bytes:
    before_central_directory, central_directory, eocd = split_unsigned_apk(unsigned_apk)
    signing_block = make_v2_signing_block(unsigned_apk, key, certificate)
    final_central_directory_offset = len(before_central_directory) + len(signing_block)
    final_eocd = bytearray(eocd)
    struct.pack_into("<I", final_eocd, 16, final_central_directory_offset)
    return before_central_directory + signing_block + central_directory + bytes(final_eocd)


def parse_v2_block(apk: bytes) -> tuple[bytes, bytes, bytes, bytes, int, int]:
    eocd_offset = find_eocd(apk)
    central_directory_offset = struct.unpack_from("<I", apk, eocd_offset + 16)[0]
    if apk[central_directory_offset - 16:central_directory_offset] != APK_SIG_BLOCK_MAGIC:
        raise ValueError("APK Signing Block magic is missing")
    block_size = struct.unpack_from("<Q", apk, central_directory_offset - 24)[0]
    block_start = central_directory_offset - block_size - 8
    if struct.unpack_from("<Q", apk, block_start)[0] != block_size:
        raise ValueError("APK Signing Block sizes disagree")
    offset = block_start + 8
    v2_value = None
    while offset < central_directory_offset - 24:
        pair_size = struct.unpack_from("<Q", apk, offset)[0]
        pair_id = struct.unpack_from("<I", apk, offset + 8)[0]
        value = apk[offset + 12:offset + 8 + pair_size]
        if pair_id == APK_SIGNATURE_SCHEME_V2_BLOCK_ID:
            v2_value = value
        offset += 8 + pair_size
    if v2_value is None:
        raise ValueError("APK Signature Scheme v2 block is missing")
    signers, end = read_length_prefixed(v2_value)
    if end != len(v2_value):
        raise ValueError("unexpected trailing v2 signer data")
    signer, end = read_length_prefixed(signers)
    if end != len(signers):
        raise ValueError("multiple v2 signers are not supported by this verifier")
    signed_data, offset = read_length_prefixed(signer)
    signatures, offset = read_length_prefixed(signer, offset)
    public_key, offset = read_length_prefixed(signer, offset)
    if offset != len(signer):
        raise ValueError("unexpected trailing signer data")
    signature_record, end = read_length_prefixed(signatures)
    if end != len(signatures):
        raise ValueError("multiple v2 signatures are not supported by this verifier")
    algorithm_id = struct.unpack_from("<I", signature_record, 0)[0]
    signature, end = read_length_prefixed(signature_record, 4)
    if algorithm_id != RSA_PKCS1_V1_5_WITH_SHA256_ID or end != len(signature_record):
        raise ValueError("unexpected v2 signature algorithm")
    return signed_data, signature, public_key, apk[eocd_offset:], block_start, central_directory_offset


def verify_v2_signature(apk: bytes, expected_certificate: x509.Certificate) -> bytes:
    signed_data, signature, public_key_bytes, eocd, block_start, central_directory_offset = parse_v2_block(apk)
    public_key = serialization.load_der_public_key(public_key_bytes)
    public_key.verify(signature, signed_data, padding.PKCS1v15(), hashes.SHA256())
    digests, offset = read_length_prefixed(signed_data)
    certificates, offset = read_length_prefixed(signed_data, offset)
    _, offset = read_length_prefixed(signed_data, offset)
    if offset != len(signed_data):
        raise ValueError("unexpected trailing signed data")
    digest_record, end = read_length_prefixed(digests)
    if end != len(digests):
        raise ValueError("unexpected additional content digests")
    algorithm_id = struct.unpack_from("<I", digest_record, 0)[0]
    expected_digest, end = read_length_prefixed(digest_record, 4)
    if algorithm_id != RSA_PKCS1_V1_5_WITH_SHA256_ID or end != len(digest_record):
        raise ValueError("unexpected content digest algorithm")
    certificate_der, end = read_length_prefixed(certificates)
    if end != len(certificates):
        raise ValueError("unexpected certificate chain")
    if certificate_der != expected_certificate.public_bytes(serialization.Encoding.DER):
        raise ValueError("v2 signer certificate does not match the release certificate")
    eocd_for_digest = bytearray(eocd)
    struct.pack_into("<I", eocd_for_digest, 16, block_start)
    central_directory = apk[central_directory_offset:find_eocd(apk)]
    actual_digest = chunked_apk_digest([apk[:block_start], central_directory, bytes(eocd_for_digest)])
    if actual_digest != expected_digest:
        raise ValueError("v2 APK content digest does not match")
    return hashlib.sha256(certificate_der).digest()


def verify_v1_payloads(apk_path: Path) -> None:
    with zipfile.ZipFile(apk_path) as archive:
        archive.testzip()
        manifest = archive.read("META-INF/MANIFEST.MF").decode("utf-8")
        sections = manifest.split("\r\n\r\n")[1:]
        for section in sections:
            if not section:
                continue
            fields = dict(line.split(": ", 1) for line in section.split("\r\n") if line)
            actual = hashlib.sha256(archive.read(fields["Name"])).digest()
            expected = base64.b64decode(fields["SHA-256-Digest"])
            if actual != expected:
                raise ValueError(f"v1 digest mismatch for {fields['Name']}")


def build(args: argparse.Namespace) -> None:
    source_root = args.source_root.resolve()
    output_apk = args.output.resolve()
    source_entry = source_root / "app/src/main/assets" / args.entry_asset
    entry_data = source_entry.read_bytes()
    key, certificate, _ = pkcs12.load_key_and_certificates(
        args.keystore.read_bytes(), args.store_password.encode("utf-8")
    )
    if key is None or certificate is None:
        raise ValueError("release key or certificate is missing")

    payloads: list[tuple[str, bytes, int]] = []
    with zipfile.ZipFile(args.base_apk) as base:
        for info in base.infolist():
            if info.is_dir() or info.filename.upper().startswith("META-INF/"):
                continue
            data = base.read(info.filename)
            if info.filename == "AndroidManifest.xml":
                data = patch_manifest(data, args.version_code, args.old_version_name, args.version_name)
            elif info.filename == "classes.dex":
                data = args.classes_dex.read_bytes() if args.classes_dex else patch_dex_entry_url(
                    data, args.old_entry_url, args.entry_url)
            elif info.filename == "assets/index.html":
                # Keep a current fallback while the DEX deliberately loads the
                # versioned filename below to bypass stale WebView asset caches.
                data = entry_data
            elif info.filename.startswith("assets/"):
                source_asset = source_root / "app/src/main" / info.filename
                if source_asset.is_file():
                    data = source_asset.read_bytes()
            payloads.append((info.filename, data, info.compress_type))

    entry_name = f"assets/{args.entry_asset}"
    if entry_name not in {name for name, _, _ in payloads}:
        payloads.append((entry_name, entry_data, zipfile.ZIP_DEFLATED))

    included = {name for name, _, _ in payloads}
    for asset in sorted((source_root / "app/src/main/assets").rglob("*")):
        if asset.is_file():
            name = "assets/" + asset.relative_to(source_root / "app/src/main/assets").as_posix()
            if name not in included:
                payloads.append((name, asset.read_bytes(), zipfile.ZIP_DEFLATED))

    v1_files = make_v1_signature_files([(name, data) for name, data, _ in payloads], key, certificate)
    unsigned_buffer = io.BytesIO()
    with zipfile.ZipFile(unsigned_buffer, "w", allowZip64=False) as archive:
        for name, data, compress_type in payloads:
            write_aligned_entry(archive, name, data, compress_type)
        for name, data in v1_files.items():
            write_aligned_entry(archive, name, data, zipfile.ZIP_DEFLATED)
    signed_apk = add_v2_signature(unsigned_buffer.getvalue(), key, certificate)
    output_apk.parent.mkdir(parents=True, exist_ok=True)
    output_apk.write_bytes(signed_apk)

    verify_v1_payloads(output_apk)
    signer_fingerprint = verify_v2_signature(signed_apk, certificate)
    with zipfile.ZipFile(output_apk) as archive:
        built_code, built_name = inspect_manifest(archive.read("AndroidManifest.xml"))
        if (built_code, built_name) != (args.version_code, args.version_name):
            raise ValueError("built manifest version does not match requested version")
        if archive.read(entry_name) != entry_data:
            raise ValueError(f"built {args.entry_asset} does not match source")
        classes_dex = archive.read("classes.dex")
        if args.entry_url.encode("ascii") not in classes_dex:
            raise ValueError("new WebView entry URL is missing from classes.dex")
        if args.old_entry_url.encode("ascii") in classes_dex:
            raise ValueError("old WebView entry URL remains in classes.dex")
    print(f"APK: {output_apk}")
    print(f"Version: {built_name} ({built_code})")
    print("Signer SHA-256: " + signer_fingerprint.hex(":").upper())


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-root", type=Path, default=Path.cwd())
    parser.add_argument("--base-apk", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--keystore", type=Path, default=Path("signing.keystore"))
    parser.add_argument("--store-password", default="android")
    parser.add_argument("--old-version-name", required=True)
    parser.add_argument("--version-name", required=True)
    parser.add_argument("--version-code", type=int, required=True)
    parser.add_argument("--entry-asset", required=True)
    parser.add_argument("--classes-dex", type=Path)
    parser.add_argument("--old-entry-url", required=True)
    parser.add_argument("--entry-url", required=True)
    return parser.parse_args()


if __name__ == "__main__":
    build(parse_args())
