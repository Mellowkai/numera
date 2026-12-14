# Numera（记账 App）· v5.0 源码

包名：com.xiaoxu.ledger
版本：5.0（versionCode 32）

## 目录结构

- assets/          前端资源（index.html、app.js、styles.css，深色模式、统计图表、图片查看器等全部在里面）
- java/            原生代码（MainActivity.java：WebView 壳、文件保存、返回键处理等）
- res/             应用图标（ic_launcher）与主题色
- AndroidManifest.xml   清单文件
- build.sh         一键构建脚本（aapt2 + javac + d8 + apksigner）
- xiaoxu.keystore  签名文件（未包含在仓库中，请自行生成）

## 如何重新构建

在安装了 Android SDK build-tools 的电脑上，把 build.sh 里的 ROOT / TOOLS / SDK 路径改成你自己的，然后执行：

    sh build.sh

产物为 xiaoxu-5.0.apk。

注意：xiaoxu.keystore 就是当前安装包用的签名，覆盖安装（升级）必须用同一把钥匙；
如果丢失这把钥匙，以后只能卸载重装（数据会丢）。
