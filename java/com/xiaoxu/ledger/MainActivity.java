package com.xiaoxu.ledger;

import android.app.Activity;
import android.content.ContentValues;
import android.content.res.Configuration;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {

    private static final int REQ_IMAGE = 2001;
    private static final int REQ_BACKUP = 2002;

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            buildUi();
        } catch (Throwable t) {
            Log.e("XiaoXu", "boot failed", t);
            TextView tv = new TextView(this);
            tv.setText("启动失败：\n\n" + Log.getStackTraceString(t));
            tv.setTextSize(12);
            tv.setPadding(40, 120, 40, 40);
            tv.setTextColor(Color.parseColor("#B00020"));
            tv.setBackgroundColor(Color.WHITE);
            setContentView(tv);
        }
    }

    private void buildUi() {
        Window window = getWindow();
        boolean night = isSystemDark();
        window.setBackgroundDrawable(new ColorDrawable(Color.parseColor(night ? "#11150F" : "#F5F6F3")));
        window.setStatusBarColor(Color.parseColor(night ? "#11150F" : "#F5F6F3"));
        window.setNavigationBarColor(Color.parseColor(night ? "#11150F" : "#FFFFFF"));
        applyLightBars(!night);

        try {
            android.view.WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.preferredRefreshRate = 120f;
            getWindow().setAttributes(lp);
        } catch (Exception ignored) {}
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor(night ? "#11150F" : "#F5F6F3"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(false);
        s.setUseWideViewPort(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(true);

        web.addJavascriptInterface(new Bridge(), "XiaoXuNative");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                pushSystemTheme();
            }
        });

        web.loadUrl("file:///android_asset/index.html");
        setContentView(web);

        registerBackCallback();
    }

    private boolean isSystemDark() {
        int mode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return mode == Configuration.UI_MODE_NIGHT_YES;
    }

    private void pushSystemTheme() {
        if (web == null) return;
        web.evaluateJavascript(
                "window.__setSystemDark && window.__setSystemDark(" + isSystemDark() + ")", null);
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        pushSystemTheme();
        boolean night = isSystemDark();
        getWindow().setStatusBarColor(Color.parseColor(night ? "#11150F" : "#F5F6F3"));
        getWindow().setNavigationBarColor(Color.parseColor(night ? "#11150F" : "#FFFFFF"));
        applyLightBars(!night);
        if (web != null) web.setBackgroundColor(Color.parseColor(night ? "#11150F" : "#F5F6F3"));
    }

    private void applyLightBars(boolean light) {
        int flags = light ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : 0;
        if (Build.VERSION.SDK_INT >= 26 && light) {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        }
        getWindow().getDecorView().setSystemUiVisibility(flags);
    }

    /* ================= JS 桥 ================= */

    private class Bridge {

        @JavascriptInterface
        public void setBars(final String color, final boolean light) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        int c = Color.parseColor(color);
                        getWindow().setStatusBarColor(c);
                        getWindow().setNavigationBarColor(c);
                        applyLightBars(light);
                        if (web != null) web.setBackgroundColor(c);
                    } catch (Exception ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void vibrate(final int ms) {
            try {
                android.os.Vibrator v = (android.os.Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (v != null) {
                    if (android.os.Build.VERSION.SDK_INT >= 26)
                        v.vibrate(android.os.VibrationEffect.createOneShot(Math.max(1, Math.min(ms, 60)), android.os.VibrationEffect.DEFAULT_AMPLITUDE));
                    else v.vibrate(Math.max(1, Math.min(ms, 60)));
                }
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void openUrl(final String url) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
                    catch (Exception ignored) {}
                }
            });
        }

        @JavascriptInterface
        public void pickImage() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                        i.addCategory(Intent.CATEGORY_OPENABLE);
                        i.setType("image/*");
                        startActivityForResult(i, REQ_IMAGE);
                    } catch (Exception e) {
                        toastUi("无法打开相册");
                    }
                }
            });
        }

        @JavascriptInterface
        public void pickBackup() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                        i.addCategory(Intent.CATEGORY_OPENABLE);
                        i.setType("*/*");
                        i.putExtra("android.content.extra.SHOW_ADVANCED", true);
                        startActivityForResult(i, REQ_BACKUP);
                    } catch (Exception e) {
                        toastUi("无法打开文件选择器");
                    }
                }
            });
        }

        @JavascriptInterface
        public void exportJson(final String json, final String filename) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String msg;
                    try {
                        msg = writeToDownloads(json, filename, "application/json");
                    } catch (Exception e) {
                        msg = "导出失败：" + e.getMessage();
                    }
                    final String m = msg;
                    redirect("window.__onExport && window.__onExport(" + jsString(m) + ")");
                }
            }).start();
        }

        @JavascriptInterface
        public void saveFile(final String content, final String filename, final String mime) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String msg;
                    try {
                        msg = writeToDownloads(content, filename,
                                (mime == null || mime.isEmpty()) ? "text/plain" : mime);
                    } catch (Exception e) {
                        msg = "导出失败：" + e.getMessage();
                    }
                    final String m = msg;
                    redirect("window.__onExport && window.__onExport(" + jsString(m) + ")");
                }
            }).start();
        }

        @JavascriptInterface
        public void saveImage(final String dataUrl, final String filename) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String msg;
                    try {
                        int comma = dataUrl.indexOf(',');
                        String b64 = (comma >= 0) ? dataUrl.substring(comma + 1) : dataUrl;
                        byte[] bytes = Base64.decode(b64, Base64.DEFAULT);

                        if (Build.VERSION.SDK_INT >= 29) {
                            ContentValues v = new ContentValues();
                            v.put(MediaStore.MediaColumns.DISPLAY_NAME, filename);
                            v.put(MediaStore.MediaColumns.MIME_TYPE, "image/jpeg");
                            v.put(MediaStore.MediaColumns.RELATIVE_PATH,
                                    Environment.DIRECTORY_PICTURES + "/Numera");
                            Uri u = getContentResolver()
                                    .insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                            if (u == null) throw new Exception("无法创建图片");
                            OutputStream os = getContentResolver().openOutputStream(u);
                            if (os == null) throw new Exception("无法写入图片");
                            os.write(bytes);
                            os.close();
                            msg = "已保存到相册 Pictures/Numera";
                        } else {
                            File dir = new File(Environment.getExternalStoragePublicDirectory(
                                    Environment.DIRECTORY_PICTURES), "Numera");
                            if (!dir.exists()) dir.mkdirs();
                            File f = new File(dir, filename);
                            FileOutputStream fos = new FileOutputStream(f);
                            fos.write(bytes);
                            fos.close();
                            msg = "已保存到 " + f.getAbsolutePath();
                        }
                    } catch (Exception e) {
                        msg = "保存失败：" + e.getMessage();
                    }
                    final String m = msg;
                    redirect("window.__onExport && window.__onExport(" + jsString(m) + ")");
                }
            }).start();
        }

        @JavascriptInterface
        public void toast(final String msg) {
            toastUi(msg);
        }
    }

    private void toastUi(final String msg) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show();
            }
        });
    }

    private void redirect(final String js) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web != null) web.evaluateJavascript(js, null);
            }
        });
    }

    private static String jsString(String s) {
        if (s == null) return "\"\"";
        StringBuilder sb = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (c < 0x20) {
                        sb.append(String.format("\\u%04x", (int) c));
                    } else {
                        sb.append(c);
                    }
            }
        }
        return sb.append('"').toString();
    }

    /* ================= 导出 ================= */

    private String writeToDownloads(String json, String filename, String mime) throws Exception {
        byte[] data = json.getBytes(StandardCharsets.UTF_8);

        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, filename);
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (uri == null) throw new Exception("无法创建文件");
            OutputStream os = getContentResolver().openOutputStream(uri);
            if (os == null) throw new Exception("无法写入文件");
            os.write(data);
            os.flush();
            os.close();
            return "已保存到 下载/" + filename;
        } else {
            File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (dir == null) dir = getFilesDir();
            if (!dir.exists()) dir.mkdirs();
            File f = new File(dir, filename);
            FileOutputStream fos = new FileOutputStream(f);
            fos.write(data);
            fos.flush();
            fos.close();
            return "已保存到 " + f.getAbsolutePath();
        }
    }

    /* ================= 选图 / 选文件 ================= */

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (resultCode != RESULT_OK || data == null || data.getData() == null) return;
        final Uri uri = data.getData();

        if (requestCode == REQ_IMAGE) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String b64 = encodeImage(uri);
                    if (b64 == null) {
                        toastUi("图片读取失败");
                        return;
                    }
                    redirect("window.__onImagePicked && window.__onImagePicked('" + b64 + "')");
                }
            }).start();
        } else if (requestCode == REQ_BACKUP) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String text = readText(uri);
                    if (text == null) {
                        toastUi("备份文件读取失败");
                        return;
                    }
                    String b64 = Base64.encodeToString(text.getBytes(StandardCharsets.UTF_8), Base64.NO_WRAP);
                    redirect("window.__onImportData && window.__onImportData('" + b64 + "')");
                }
            }).start();
        }
    }

    private String readText(Uri uri) {
        try {
            InputStream in = getContentResolver().openInputStream(uri);
            if (in == null) return null;
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
            in.close();
            return new String(bos.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return null;
        }
    }

    private String encodeImage(Uri uri) {
        try {
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            InputStream in1 = getContentResolver().openInputStream(uri);
            BitmapFactory.decodeStream(in1, null, bounds);
            if (in1 != null) in1.close();

            int sample = 1;
            int maxSide = Math.max(bounds.outWidth, bounds.outHeight);
            while (maxSide / sample > 1600) sample *= 2;

            BitmapFactory.Options opt = new BitmapFactory.Options();
            opt.inSampleSize = sample;
            InputStream in2 = getContentResolver().openInputStream(uri);
            Bitmap bmp = BitmapFactory.decodeStream(in2, null, opt);
            if (in2 != null) in2.close();
            if (bmp == null) return null;

            int w = bmp.getWidth(), h = bmp.getHeight();
            int limit = 1000;
            if (w > limit || h > limit) {
                float sc = limit / (float) Math.max(w, h);
                Bitmap scaled = Bitmap.createScaledBitmap(bmp, Math.round(w * sc), Math.round(h * sc), true);
                if (scaled != bmp) bmp.recycle();
                bmp = scaled;
            }

            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            bmp.compress(Bitmap.CompressFormat.JPEG, 78, bos);
            bmp.recycle();
            byte[] bytes = bos.toByteArray();
            return "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP);
        } catch (Exception e) {
            return null;
        }
    }

    /* ================= 生命周期 ================= */

    private long lastBackAt = 0;

    /** 统一返回处理：只有 JS 明确表示“没处理”才真正退出 */
    private void handleBack() {
        long now = System.currentTimeMillis();
        if (now - lastBackAt < 350) return;   // 防止系统/回调重复触发
        lastBackAt = now;

        if (web == null) {
            finish();
            return;
        }

        web.evaluateJavascript(
                "(window.xiaoxuBack && window.xiaoxuBack()) === true ? '1' : '0'",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        // 只有明确的 '0' 才退出；null/异常一律视为已处理，避免误退
                        if ("\"0\"".equals(value) || "0".equals(value)) {
                            finish();
                        }
                    }
                });
    }

    @Override
    public void onBackPressed() {
        handleBack();
    }

    private void registerBackCallback() {
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            try {
                getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                        android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                        new android.window.OnBackInvokedCallback() {
                            @Override
                            public void onBackInvoked() {
                                handleBack();
                            }
                        });
            } catch (Throwable ignored) {
            }
        }
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
