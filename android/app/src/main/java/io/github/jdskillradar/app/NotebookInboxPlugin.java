package io.github.jdskillradar.app;

import android.content.Intent;
import android.content.pm.ProviderInfo;
import android.graphics.BitmapFactory;
import android.net.Uri;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.UUID;

@CapacitorPlugin(name = "NotebookInbox")
public class NotebookInboxPlugin extends Plugin {
    private static final int LIMIT = 24 * 1024 * 1024;
    private File folder() { return new File(getContext().getFilesDir(), "notebook-incoming"); }
    private File[] items() {
        File[] files = folder().listFiles((dir, name) -> name.endsWith(".image"));
        return files == null ? new File[0] : files;
    }
    @Override
    @SuppressWarnings("deprecation")
    protected void handleOnNewIntent(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction()) ||
            intent.getType() == null || !intent.getType().startsWith("image/")) return;
        Object stream = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        Uri uri = stream instanceof Uri ? (Uri) stream : null;
        if (uri == null && intent.getClipData() != null && intent.getClipData().getItemCount() == 1)
            uri = intent.getClipData().getItemAt(0).getUri();
        if (uri == null || !"content".equals(uri.getScheme()) || uri.getAuthority() == null) return;
        ProviderInfo provider = getContext().getPackageManager().resolveContentProvider(uri.getAuthority(), 0);
        if (uri.getAuthority().startsWith(getContext().getPackageName()) ||
            (provider != null && getContext().getPackageName().equals(provider.packageName))) return;
        final Uri source = uri;
        intent.setAction(null);
        bridge.execute(() -> copy(source));
    }
    private void copy(Uri source) {
        File dir = folder(), temp = null;
        JSObject event = new JSObject();
        try {
            if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException();
            File[] pending = items();
            long bytes = 0;
            for (File f : pending) bytes += f.length();
            if (pending.length >= 32 || bytes > 96L * 1024 * 1024) throw new IOException();
            String id = UUID.randomUUID().toString();
            temp = new File(dir, id + ".part");
            try (InputStream in = getContext().getContentResolver().openInputStream(source);
                 FileOutputStream out = new FileOutputStream(temp)) {
                if (in == null) throw new IOException();
                byte[] buf = new byte[32768];
                int n, total = 0;
                while ((n = in.read(buf)) != -1) {
                    total += n;
                    if (total > LIMIT) throw new IOException();
                    out.write(buf, 0, n);
                }
            }
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(temp.getPath(), bounds);
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0 || (long)bounds.outWidth * bounds.outHeight > 64000000L ||
                !temp.renameTo(new File(dir, id + ".image"))) throw new IOException();
        } catch (IOException | RuntimeException ex) {
            event.put("error", "未收到截图，请从相册重新分享一张 24 MB 以内的图片。");
        } finally {
            if (temp != null && temp.exists()) temp.delete();
        }
        notifyListeners("incoming", event, true);
    }
    @PluginMethod
    public void list(PluginCall call) {
        JSArray rows = new JSArray();
        File[] files = items();
        Arrays.sort(files, (a, b) -> Long.compare(a.lastModified(), b.lastModified()));
        for (File f : files) {
            JSObject row = new JSObject();
            row.put("id", f.getName().replace(".image", ""));
            row.put("uri", Uri.fromFile(f).toString());
            rows.put(row);
        }
        JSObject response = new JSObject();
        response.put("items", rows);
        call.resolve(response);
    }
    @PluginMethod
    public void ack(PluginCall call) {
        String id = call.getString("id", "");
        if (id == null || !id.matches("[0-9a-fA-F-]{36}")) { call.reject("Invalid image id"); return; }
        File f = new File(folder(), id + ".image");
        if (f.exists() && !f.delete()) { call.reject("Cannot remove staged image"); return; }
        call.resolve();
    }
}
