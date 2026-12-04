# Development

```bash
npm install
npm run dev
npm run build
```

The first run starts with an empty local snapshot. Enter a birth date, then use the map, day point, chapters, and important days. The app migrates the previous draft's localStorage data into IndexedDB when available.

## 日历首页的 beUI 接入

| beUI 组件 | 首页用途 |
| --- | --- |
| `@beui/button-base` | 设置、写下今天发生的事、地图与日期列表切换、保存日点 |
| `@beui/checkbox` | 节假日和周末筛选、将选中日期标为重要日子 |

1. 从 [beUI Button Base](https://beui.dev/r/button-base.json) 和 [beUI Checkbox](https://beui.dev/r/checkbox.json) 获取注册表源码。项目已将所需的按压与勾选反馈适配到 `src/components/beui/controls.tsx`，并随组件保留上游 MIT 许可证。
2. 使用 `npm ci` 安装锁定依赖。组件运行时依赖 Motion，`src/main.tsx` 通过 `LazyMotion` 加载 `domAnimation`，控件尊重系统的减少动态效果设置。
3. 在 `src/App.tsx` 绑定现有的 `onClick`、`checked` 和 `onCheckedChange`。使用 `src/styles.css` 的暖纸色、墨水绿、旧红和方角控件，沿用 Vite 的现有 CSS 配置。
4. 使用 `npm run dev` 检查手机和桌面布局、键盘焦点、日期列表和日点保存，再运行 `npm run build` 验证生产构建。
