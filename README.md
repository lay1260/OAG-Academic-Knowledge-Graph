# OAG学术数据可视化系统

基于React + Vite构建的现代化学术数据可视化系统，提供四个大屏的数据可视化功能，展示2000年后学术生态的宏观走向和深度分析。

## 项目结构

```
system/
├── src/
│   ├── components/          # 组件
│   │   ├── Sidebar.jsx      # 侧边栏导航
│   │   ├── Sidebar.css
│   │   ├── ChartCard.jsx    # 图表卡片容器
│   │   ├── ChartCard.css
│   │   └── charts/          # 图表组件
│   │       ├── YearlyPaperProduction.jsx    # 年度论文产量
│   │       ├── YearlyCitations.jsx          # 年度累计引用与平均引用
│   │       ├── TopicShare.jsx               # 领域（主题）份额
│   │       ├── TopOrgs.jsx                  # 机构Top排行榜
│   │       ├── KeywordTimeline.jsx          # 关键词时间轴
│   │       ├── HotspotEvolutionSankey.jsx   # 热点演化桑基图
│   │       ├── DomainEvolution.jsx         # 领域演化
│   │       ├── VenueBoxplotHeatmap.jsx      # 期刊箱线图热力图
│   │       ├── BurstRadar.jsx               # 突现检测雷达图
│   │       ├── CoreNetwork3D.jsx            # 核心论文关系网络
│   │       ├── AuthorCoauthorDandelion.jsx  # 作者合著社群
│   │       ├── TopicPaperTree.jsx           # 主题-论文关联
│   │       ├── SimilarPapersStar.jsx        # 相似论文推荐
│   │       ├── Galaxy3D.jsx                 # 3D分层影响力人才星系图
│   │       ├── OrgVenueSankey.jsx           # 机构→期刊桑基图
│   │       ├── SpatiotemporalFlow.jsx       # 人才-引用时空耦合流图
│   │       ├── Pareto3DEnhanced.jsx         # 帕累托多维分析
│   │       └── ... (更多图表组件)
│   ├── pages/               # 页面
│   │   ├── Overview.jsx     # 概览板
│   │   ├── SubDomains.jsx   # 领域纵深板
│   │   ├── Networks.jsx     # 网络关系板
│   │   ├── Influence.jsx    # 影响力传播板
│   │   ├── Overview.css
│   │   └── Page.css
│   ├── services/            # 服务
│   │   └── dataService.js   # 数据服务（加载JSON数据）
│   ├── styles/              # 样式
│   │   ├── index.css        # 全局样式
│   │   └── App.css          # 应用样式
│   ├── App.jsx              # 主应用组件
│   └── main.jsx             # 入口文件
├── public/                  # 静态资源
│   └── oag/                 # 数据文件目录（需配置符号链接）
│       └── oag/             # 统计数据JSON文件
├── index.html               # HTML模板
├── package.json             # 项目配置
├── vite.config.js           # Vite配置
├── README.md                # 项目说明
├── 数据文件配置说明.md      # 数据文件配置指南
└── 启动指南.md              # 启动和部署指南
```

## 功能模块

### 1. 概览板
展示2000年后学术生态的宏观走向，包含以下图表：
- **年度论文产量**：堆叠柱状图，展示各年度论文产量趋势
- **年度累计引用与平均引用**：瀑布图 + 折线图，展示引用增长趋势
- **领域（主题）份额**：雷达图，展示各领域占比分布
- **机构Top排行榜**：水平带状金字塔条形图，展示顶级机构排名
- **关键词时间轴**：时间轴图表，展示关键词热度演化

### 2. 领域纵深板
深入分析各细分领域的发展情况：
- **热点演化**：Sankey流图，展示研究热点的演化路径
- **领域演化**：时间序列图表，展示领域发展趋势
- **期刊/会议生态**：箱线图 + 热力图，展示期刊会议分布
- **突现检测**：雷达图，检测突现的研究主题
- **关键词共现网络**：3D网络图，展示关键词关联关系

### 3. 网络关系板
分析论文、作者、机构之间的网络关系：
- **核心论文关系网络**：3D力导向图，展示核心论文及其引用关系
- **作者合著社群**：蒲公英图，展示作者合作网络
- **主题-论文关联**：树状图，展示主题与论文的关联
- **相似论文推荐**：星状图，基于特征相似度推荐论文

### 4. 影响力传播板
从"论文-作者-机构-期刊"的四维关系出发，结合地理与时间，洞察科研影响力的演化轨迹：
- **3D分层影响力·人才星系图**：Three.js 3D可视化，展示人才和论文的层级关系
- **机构→期刊桑基图**：动态流场桑基图，展示机构到期刊的论文流向
- **人才-引用时空耦合流图**：Leaflet地图可视化，展示人才流动和引用传播的时空耦合
- **帕累托多维分析**：3D环形图 + 折线图，分析作者贡献的帕累托分布

## 技术栈

- **React 18** - UI框架
- **Vite 5** - 构建工具和开发服务器
- **ECharts 5** - 2D图表库（柱状图、折线图、雷达图、桑基图等）
- **Three.js** - 3D可视化库（3D星系图、3D网络图等）
- **Leaflet** - 地图可视化库（时空耦合流图）
- **React Router** - 路由管理
- **echarts-for-react** - ECharts的React封装

## 安装和运行

### 前置要求

- Node.js >= 16.0.0
- npm >= 7.0.0

### 安装依赖

```bash
cd oag/system
npm install
```

### 配置数据文件

数据文件需要放在 `public/oag/oag/` 目录下。推荐使用符号链接：

**Windows (PowerShell):**
```powershell
cd oag/system/public
New-Item -ItemType SymbolicLink -Path "oag" -Target "..\..\oag"
```

**Linux/Mac:**
```bash
cd oag/system/public
ln -s ../../oag oag
```

详细配置说明请参考 [数据文件配置说明.md](./数据文件配置说明.md)

### 开发模式

```bash
npm run dev
```

系统会自动在浏览器中打开 http://localhost:3000

### 构建生产版本

```bash
npm run build
```

构建产物将输出到 `dist/` 目录。

### 预览生产版本

```bash
npm run preview
```

预览构建后的生产版本，默认访问 http://localhost:4173

## 数据源

系统使用以下统计数据文件（位于 `public/oag/oag/` 目录）：

### 基础统计
- `precomputed_recent.json` - 基础统计数据
- `precomputed_summary_1_expanded.json` - 历史年度概览（2000-2024）

### 阶段统计
- `precomputed_stage3.json` - 学科分类、关键词趋势、引用年龄等
- `precomputed_stage4.json` - 主题建模、突增检测
- `precomputed_stage5_topics.json` - 学科领域和CS子主题
- `precomputed_stage6_citations.json` - 领域引用数据
- `precomputed_stage7_citations.json` - 按窗口类型的引用数据
- `precomputed_stage8_sample_counts.json` - 样本计数数据
- `precomputed_stage9_network_v3.json` - 网络关系数据（v3版本）
- `precomputed_stage9_network.json` - 网络关系数据（旧版本）
- `precomputed_stage10_influence.json` - 影响力传播数据
- `precomputed_stage11_spatiotemporal.json` - 时空耦合数据

### 元数据和分类
- `attention_network_metadata.json` - Attention网络元数据
- `keyword_domain_classification.json` - 关键词领域分类（主文件）
- `keyword_domain_classification_batch2.json` ~ `batch10.json` - 关键词分类批次文件
- `orgs_geocoded.json` - 机构地理编码数据

详细数据说明请参考 `统计数据文件说明.md`

## 设计特点

- **淡蓝色主题**: 以淡蓝色为主色调，营造科技感
- **玻璃态效果**: 使用backdrop-filter实现毛玻璃效果
- **渐变背景**: 使用渐变背景增加层次感
- **动画效果**: 平滑的过渡动画提升用户体验
- **响应式设计**: 支持不同屏幕尺寸
- **3D可视化**: 使用Three.js实现3D图表，增强视觉冲击力
- **交互式图表**: 支持缩放、拖拽、筛选等交互操作

## 开发计划

- [x] 项目框架搭建
- [x] 侧边栏导航
- [x] 四个大屏基础页面
- [x] 数据加载和API集成
- [x] 图表组件开发
- [x] 交互功能实现
- [x] 3D可视化实现
- [x] 地图可视化实现
- [ ] 响应式优化
- [ ] 性能优化
- [ ] 单元测试

## 部署

### 静态部署

构建完成后，将 `dist/` 目录部署到任何静态文件服务器：

```bash
npm run build
# 将 dist/ 目录内容部署到服务器
```

### Nginx配置示例

```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /path/to/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /oag {
        alias /path/to/public/oag;
    }
}
```

## 常见问题

### Q: 数据文件加载失败？

A: 检查数据文件是否正确放置在 `public/oag/oag/` 目录，或是否正确配置了符号链接。

### Q: 端口被占用怎么办？

A: 修改 `vite.config.js` 中的端口号：

```js
server: {
  port: 3001,  // 修改为其他端口
}
```

### Q: 如何添加新的图表？

A: 在 `src/components/charts/` 目录下创建新的图表组件，然后在对应的页面组件中引入使用。

### Q: 打包后资源路径错误？

A: 确保 `vite.config.js` 中 `base` 配置正确，或使用相对路径。

## 许可证

MIT
