package com.example.novelaiaccount;

import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.*;
import org.json.*;

// Only individual original images in this transfer receive a read grant.
public final class MvFrames extends ContentProvider {
    private static final String AUTH="com.example.novelaiaccount.r.mvframes";
    private static final String PLAN="[0-9]{10,18}-[a-f0-9]{24}";
    private static final String FRAME="[0-9A-Z]{1,6}-[0-9A-Z]{1,4}";
    private static final String BOARD="board-[a-f0-9]{32}";
    static Intent delivery(String raw) throws Exception {
        JSONObject job=new JSONObject(raw);
        JSONArray cues=job.optJSONArray("cues");
        String plan=cues==null ? job.getString("plan_id") : "board-"+java.util.UUID.randomUUID().toString().replace("-","");
        byte[] timeline=null;
        if(cues!=null){
            timeline=cues.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
            if(cues.length()<1 || cues.length()>200 || timeline.length>320*1024)
                throw new IOException("스토리보드 컷 수 또는 자막 용량을 확인하세요.");
        }
        JSONArray items=job.getJSONArray("pictures");
        if((cues==null && !plan.matches(PLAN)) || items.length()>(cues==null?1000:cues.length())) throw new IOException("연출 번호를 확인하세요.");
        ClipData clip=null;
        for(int i=0;i<items.length();i++){
            JSONObject item=items.getJSONObject(i);
            String frame=item.getString("id");
            String[] cache=NativeCore.resolveCachedFile("cache",item.getString("cache"));
            if(!frame.matches(FRAME) || cache==null) throw new IOException(frame+" 원본이 없어요. 해당 그림을 다시 생성해 주세요.");
            String name=new File(cache[0]).getName();
            Uri uri=new Uri.Builder().scheme("content").authority(AUTH).appendPath(plan).appendPath(frame).appendPath(name).build();
            if(clip==null) clip=ClipData.newRawUri("MVTool",uri);
            else clip.addItem(new ClipData.Item(uri));
        }
        if(clip==null)throw new IOException("생성한 그림이 없습니다.");
        Intent intent=new Intent("io.github.stockyandere.mvtool.IMPORT_FRAMES")
            .setPackage("io.github.stockyandere.mvtool").setType(cues==null ? "application/vnd.mvtool.frames" : "application/vnd.mvtool.storyboard")
            .putExtra("plan_id",plan).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if(timeline!=null) intent.putExtra("storyboard",timeline);
        intent.setClipData(clip);
        return intent;
    }

    @Override public boolean onCreate(){return true;}
    @Override public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{
        java.util.List<String> parts=uri.getPathSegments();
        if(!"r".equals(mode)||parts.size()!=3||(!parts.get(0).matches(PLAN)&&!parts.get(0).matches(BOARD))||!parts.get(1).matches(FRAME)
            ||!parts.get(2).matches("img_[a-fA-F0-9]{16,64}[.](png|webp|jpg)"))throw new FileNotFoundException();
        File file=new File(new File(getContext().getFilesDir(),"generated_image_archive"),parts.get(2));
        return ParcelFileDescriptor.open(file,ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public String getType(Uri uri){return "image/*";}
    @Override public Cursor query(Uri u,String[] p,String s,String[] a,String o){return null;}
    @Override public Uri insert(Uri u,ContentValues v){throw new UnsupportedOperationException();}
    @Override public int delete(Uri u,String s,String[] a){throw new UnsupportedOperationException();}
    @Override public int update(Uri u,ContentValues v,String s,String[] a){throw new UnsupportedOperationException();}
}
