# macOS Dock 显示正确图标

## 原因

- 用 **`pnpm tauri dev`** 时，启动的是**可执行文件**，不是 .app，系统会显示默认图标。
- 只有通过 **.app 包** 启动时，Dock 才会使用 `icons/icon.icns` 里的品牌图标。

## 操作步骤

1. **先完整构建一次**（会把当前 `public/opseeky-logo.svg` 生成的图标打进 .app）：
   ```bash
   pnpm tauri build
   ```

2. **刷新 Dock 图标缓存**（避免还显示旧图标）：
   ```bash
   pnpm run dock-refresh
   ```
   或直接执行：`killall Dock`

3. **用 .app 启动应用**（不要用 `pnpm tauri dev`）：
   ```bash
   open "src-tauri/target/release/bundle/macos/OpSeeky Desktop.app"
   ```
   或使用脚本（会先构建再打开）：
   ```bash
   pnpm run open-app
   ```

## 日常开发

- 需要**热更新**时：用 `pnpm tauri dev`，此时 Dock 会是系统默认图标，属正常现象。
- 需要**在 Dock 里看到品牌 logo** 时：用上面步骤 3 的 .app 启动即可。

## 更换图标后

若修改了 `public/opseeky-logo.svg`，需重新生成各平台图标并再构建一次：

```bash
pnpm tauri icon public/opseeky-logo.svg
pnpm tauri build
```

然后按上面步骤 2、3 刷新 Dock 并用 .app 打开。
