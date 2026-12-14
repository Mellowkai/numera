# Numera

**数字有序，账目清晰。**

一款纯本地的 Android 记账 App。没有账号、没有云端、没有广告，所有数据只存在你自己的手机里。

## 下载安装

到 [Releases](https://github.com/Mellowkai/numera/releases) 下载 `numera-5.1.apk` 直接安装（Android 6.0+）。

## 界面预览

<p align="center">
  <img src="docs/screenshots/assets.png" width="19%" alt="资产" />
  <img src="docs/screenshots/ledger.png" width="19%" alt="记账" />
  <img src="docs/screenshots/stats-month.png" width="19%" alt="月统计" />
  <img src="docs/screenshots/stats-week.png" width="19%" alt="周统计" />
  <img src="docs/screenshots/timer.png" width="19%" alt="专注计时" />
</p>

## 功能

- **快速记账**：餐饮、购物、交通、医疗等分类，金额、备注、日期一气呵成
- **资产管理**：记录每件物品的价格和购入日期，自动算日均持有成本，越用越划算一目了然
- **资产分析**：总资产走势图，看清自己的家底变化
- **统计报表**：按月汇总收支，分类占比一清二楚
- **图片附件**：账单可以附照片，发票、小票随手存
- **导入导出**：JSON 备份与恢复，数据自己掌控，换机不丢账
- **液态玻璃底栏**：可拖动的玻璃泡导航，弹簧滑动带震动反馈
- **深色玻璃拟态**：深绿光晕背景 + 半透明玻璃卡片

## 技术实现

- 原生层：Java 编写的 WebView 壳（`java/com/xiaoxu/ledger/MainActivity.java`），负责文件保存、图片选择、状态栏适配等系统能力
- 前端：纯 HTML / CSS / JavaScript（`assets/`），无框架、无构建工具，数据存于 localStorage
- 构建：`build.sh` 一键构建（aapt2 + javac + d8 + apksigner），不依赖 Gradle / Android Studio

## 目录结构

```
assets/               前端资源（index.html、app.js、styles.css）
java/                 原生代码（WebView 壳与 JS 桥）
res/                  应用图标与主题色
AndroidManifest.xml   清单文件
build.sh              一键构建脚本
```

## 自行构建

在装有 Android SDK build-tools 的电脑上，把 `build.sh` 里的 `ROOT` / `TOOLS` / `SDK` 路径改成你自己的，设置签名密码环境变量后执行：

```sh
KEYSTORE_PASS=你的密码 sh build.sh
```

产物为 `xiaoxu-5.1.apk`。签名文件 `xiaoxu.keystore` 未包含在仓库中，首次构建会自动生成；覆盖升级必须使用同一把钥匙，请妥善保管。

## 说明

- 包名：`com.xiaoxu.ledger`
- 版本：5.1（versionCode 51）
- 本 App 不联网、不收集任何数据
