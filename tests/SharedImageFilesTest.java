package com.example.novelaiaccount;
import java.io.*;import java.nio.file.*;import java.util.*;
public final class SharedImageFilesTest {
 static int checks;static void check(boolean v){checks++;if(!v)throw new AssertionError("check "+checks);}
 interface Operation{void run()throws Exception;}
 static void rejects(Operation op)throws Exception{try{op.run();throw new AssertionError("accepted invalid input");}catch(IOException expected){checks++;}}
 public static void main(String[] args)throws Exception{
  File cache=Files.createTempDirectory("image-transfer-test").toFile();SharedImageFiles store=new SharedImageFiles(cache);
  byte[] source=new byte[SharedImageFiles.CHUNK*2+31];new Random(7).nextBytes(source);
  File image=store.copy(new ByteArrayInputStream(source),"png");check(Arrays.equals(source,Files.readAllBytes(image.toPath())));
  ByteArrayOutputStream joined=new ByteArrayOutputStream();for(int off=0;off<source.length;){byte[] part=store.chunk(image.getName(),off);joined.write(part);off+=part.length;}check(Arrays.equals(source,joined.toByteArray()));
  rejects(()->store.resolve("../account.json"));rejects(()->store.resolve(image.getAbsolutePath()));rejects(()->store.chunk(image.getName(),-1));rejects(()->store.chunk(image.getName(),source.length));rejects(()->store.copy(new ByteArrayInputStream(new byte[0]),"png"));rejects(()->store.copy(new ByteArrayInputStream(source),"../png"));
  File second=store.copy(new ByteArrayInputStream(source),"webp");check(!second.equals(image));
  InputStream tooBig=new InputStream(){long left=SharedImageFiles.LIMIT+1L;public int read(){if(left--<=0)return -1;return 1;}public int read(byte[] b,int o,int l){if(left<=0)return -1;int len=(int)Math.min(left,l);Arrays.fill(b,o,o+len,(byte)1);left-=len;return len;}};
  rejects(()->store.copy(tooBig,"png"));check(image.getParentFile().list().length==2);
  File secret=new File(cache,"account.json");Files.write(secret.toPath(),source);Path link=new File(image.getParentFile(),"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.png").toPath();Files.createSymbolicLink(link,secret.toPath());rejects(()->store.resolve(link.getFileName().toString()));
  image.setLastModified(System.currentTimeMillis()-25*60*60*1000L);store.cleanup(System.currentTimeMillis());check(!image.exists());check(second.exists());check(secret.exists());store.remove(second.getName());check(!second.exists());
  for(File f:image.getParentFile().listFiles())f.delete();image.getParentFile().delete();secret.delete();cache.delete();System.out.println("Shared original image checks: "+checks);
 }
}
