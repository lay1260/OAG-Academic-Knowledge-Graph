import React from 'react'
import './Page.css'

const Details = () => {
  return (
    <div className="page-container">
      <div className="page-header">
        <h1>细节与探索板</h1>
        <p>可钻取的单篇/单作者/单机构分析 - 提供可交互的钻取工具</p>
      </div>
      
      <div className="page-content">
        <div className="grid grid-3">
          <div className="card">
            <h3>单篇报告视图</h3>
            <p className="placeholder-text">论文元数据卡 + 引用时间折线图 + 引用网络缩图 + 关键词云</p>
          </div>
          <div className="card">
            <h3>单作者报告视图</h3>
            <p className="placeholder-text">时间轴（按年产出）+ 合著网络 + 雷达画像 + 机构流动</p>
          </div>
          <div className="card">
            <h3>单机构报告视图</h3>
            <p className="placeholder-text">地图/热力图 + 合作网络 + 主题偏好词云</p>
          </div>
        </div>
        
        <div className="grid grid-1">
          <div className="card">
            <h3>文献相似度/推荐</h3>
            <p className="placeholder-text">余弦相似度热力矩阵或近邻树（层次聚类树）</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Details

