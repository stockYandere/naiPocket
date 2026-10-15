package com.example.novelaiaccount;
import java.io.*;
import java.util.UUID;

/** Original image bytes, isolated from account data and generation history. */
final class SharedImageFiles {
 static final int LIMIT=48*1024*1024, CHUNK=128*1024;
 private final File directory;
 SharedImageFiles(File cache)throws IOException{
  directory=new File(cache,"pocket-transfer").getCanonicalFile();
  if(!directory.isDirectory()&&!directory.mkdirs())throw new IOException("이미지 전달 위치를 만들지 못했어요.");
 }
 synchronized File copy(InputStream input,String extension)throws IOException{
  if(input==null)throw new IOException("이미지를 읽지 못했어요.");
  if(!extension.matches("png|jpg|webp|gif|bmp"))throw new IOException("지원하지 않는 이미지 형식이에요.");
  cleanup(System.currentTimeMillis());
  File file=new File(directory,UUID.randomUUID().toString().replace("-","")+"."+extension);
  try(InputStream in=input;OutputStream out=new FileOutputStream(file)){
   byte[] buffer=new byte[32768];long count=0;int length;
   while((length=in.read(buffer))!=-1){
    count+=length;if(count>LIMIT)throw new IOException("48MB 이하 이미지만 지원해요.");
    if(Thread.currentThread().isInterrupted())throw new IOException("이미지 전달이 취소됐어요.");
    out.write(buffer,0,length);
   }
   if(count==0)throw new IOException("이미지 파일이 비어 있어요.");
  }catch(IOException|RuntimeException e){file.delete();throw e;}
  return file;
 }
 File resolve(String name)throws IOException{
  if(name==null||!name.matches("[a-f0-9]{32}\\.(png|jpg|webp|gif|bmp)"))throw new IOException("잘못된 이미지 주소예요.");
  File file=new File(directory,name).getCanonicalFile();
  if(!directory.equals(file.getParentFile())||!file.isFile()||file.length()>LIMIT)throw new IOException("전달할 이미지를 찾지 못했어요.");
  return file;
 }
 byte[] chunk(String name,long offset)throws IOException{
  File file=resolve(name);
  if(offset<0||offset>=file.length())throw new IOException("잘못된 이미지 위치예요.");
  try(RandomAccessFile in=new RandomAccessFile(file,"r")){
   in.seek(offset);byte[] data=new byte[(int)Math.min(CHUNK,file.length()-offset)];in.readFully(data);return data;
  }
 }
 void remove(String name){try{resolve(name).delete();}catch(IOException ignored){}}
 void cleanup(long now){
  File[] files=directory.listFiles();if(files==null)return;
  for(File f:files)if(f.getName().matches("[a-f0-9]{32}\\.(png|jpg|webp|gif|bmp)")&&now-f.lastModified()>24*60*60*1000L)f.delete();
 }
}
