import React, { useEffect, useState } from 'react'
import { getStage9PaperNodes, getStage9CitationEdges } from '../../services/dataService'
import './CorePaperInfoCard.css'

const CorePaperInfoCard = ({ paper, isActive }) => {
  const [currentLayer, setCurrentLayer] = useState(0) // 0=元数据, 1=关键词, 2=引用快照
  const [citationPapers, setCitationPapers] = useState({ cited: [], citing: [] })

  useEffect(() => {
    if (paper) {
      loadCitationData()
    }
  }, [paper])

  const loadCitationData = async () => {
    try {
      const [nodes, edges] = await Promise.all([
        getStage9PaperNodes(),
        getStage9CitationEdges()
      ])
      
      const paperId = paper.paper_id
      const nodeMap = new Map(nodes.map(p => [p.paper_id, p]))
      
      // 获取引用核心论文的论文（被引用）
      const cited = edges
        .filter(edge => edge.target === paperId)
        .slice(0, 5)
        .map(edge => nodeMap.get(edge.source))
        .filter(Boolean)
      
      // 获取核心论文引用的论文（引用）
      const citing = edges
        .filter(edge => edge.source === paperId)
        .slice(0, 5)
        .map(edge => nodeMap.get(edge.target))
        .filter(Boolean)
      
      setCitationPapers({ cited, citing })
    } catch (error) {
      console.error('加载引用数据失败:', error)
    }
  }

  if (!paper) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100%',
        color: '#87CEEB'
      }}>
        加载数据中...
      </div>
    )
  }

  // 关键词词云数据
  const keywords = paper.keywords || []

  return (
    <div className="info-card-container">
      {/* 卷轴层切换指示器 */}
      <div className="layer-indicator">
        {[0, 1, 2].map(layer => (
          <div
            key={layer}
            className={`layer-dot ${currentLayer === layer ? 'active' : ''}`}
            onClick={() => setCurrentLayer(layer)}
          />
        ))}
      </div>

      {/* 层1：元数据层 */}
      {currentLayer === 0 && (
        <div className="info-layer metadata-layer">
          <div className="layer-header">
            <h2>论文元数据</h2>
          </div>
          <div className="metadata-content">
            <div className="metadata-left">
              <div className="metadata-item">
                <span className="label">标题:</span>
                <span className="value">{paper.title || 'Attention Is All You Need'}</span>
              </div>
              <div className="metadata-item">
                <span className="label">年份:</span>
                <span className="value">{paper.year || 2017}</span>
              </div>
              {paper.arxiv_id && (
                <div className="metadata-item">
                  <span className="label">ArXiv ID:</span>
                  <span className="value">{paper.arxiv_id}</span>
                </div>
              )}
              {paper.doi && (
                <div className="metadata-item">
                  <span className="label">DOI:</span>
                  <span className="value">{paper.doi}</span>
                </div>
              )}
              {paper.venue && (
                <div className="metadata-item">
                  <span className="label">期刊/会议:</span>
                  <span className="value">{paper.venue}</span>
                </div>
              )}
              {paper.authors && paper.authors.length > 0 && (
                <div className="metadata-item">
                  <span className="label">作者:</span>
                  <span className="value">{paper.authors.slice(0, 5).join(', ')}{paper.authors.length > 5 ? '...' : ''}</span>
                </div>
              )}
            </div>
            <div className="metadata-right">
              <div className="metric-card">
                <div className="metric-icon">📊</div>
                <div className="metric-value">{paper.n_citation || 0}</div>
                <div className="metric-label">被引量</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 层2：关键词层 */}
      {currentLayer === 1 && (
        <div className="info-layer keywords-layer">
          <div className="layer-header">
            <h2>关键词词云</h2>
          </div>
          <div className="keywords-content">
            {keywords.length > 0 ? (
              <div className="keyword-cloud">
                {keywords.slice(0, 20).map((keyword, idx) => (
                  <span
                    key={idx}
                    className="keyword-tag"
                    style={{
                      fontSize: `${12 + Math.random() * 8}px`,
                      color: `hsl(${idx * 30}, 70%, 60%)`
                    }}
                  >
                    {keyword}
                  </span>
                ))}
              </div>
            ) : (
              <div className="no-keywords">暂无关键词数据</div>
            )}
          </div>
        </div>
      )}

      {/* 层3：引用快照层 */}
      {currentLayer === 2 && (
        <div className="info-layer citation-layer">
          <div className="layer-header">
            <h2>引用关系快照</h2>
          </div>
          <div className="citation-content">
            <div className="citation-section">
              <h3>引用论文 (Top 5)</h3>
              <ul className="citation-list">
                {citationPapers.citing.map((p, idx) => (
                  <li key={idx} className="citation-item">
                    {p?.title || `Paper ${p?.paper_id}`}
                  </li>
                ))}
                {citationPapers.citing.length === 0 && <li className="no-data">暂无数据</li>}
              </ul>
            </div>
            <div className="citation-section">
              <h3>被引用论文 (Top 5)</h3>
              <ul className="citation-list">
                {citationPapers.cited.map((p, idx) => (
                  <li key={idx} className="citation-item">
                    {p?.title || `Paper ${p?.paper_id}`}
                  </li>
                ))}
                {citationPapers.cited.length === 0 && <li className="no-data">暂无数据</li>}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 滑动控制提示 */}
      <div className="swipe-hint">
        {currentLayer > 0 && (
          <button 
            className="swipe-button left"
            onClick={() => setCurrentLayer(currentLayer - 1)}
          >
            ←
          </button>
        )}
        {currentLayer < 2 && (
          <button 
            className="swipe-button right"
            onClick={() => setCurrentLayer(currentLayer + 1)}
          >
            →
          </button>
        )}
      </div>
    </div>
  )
}

export default CorePaperInfoCard

