import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { 
  getAttentionNetworkMetadata,
  getStage9PaperSimilarities,
  getStage9KeywordClusters
} from '../../services/dataService'
import CorePaperInfoCard from './CorePaperInfoCard'
import './CoreNetwork3D.css'

const CoreNetwork3D = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [layoutMode, setLayoutMode] = useState('force') // 'force', 'embedding', 'keyword'
  const [hoveredPaperId, setHoveredPaperId] = useState(null)
  const [clickedPaperId, setClickedPaperId] = useState(null)
  const [paperNodes, setPaperNodes] = useState([])
  const [relations, setRelations] = useState([])
  const [priorWorks, setPriorWorks] = useState([])
  const [derivativeWorks, setDerivativeWorks] = useState([])
  const [showPriorWorks, setShowPriorWorks] = useState(false)
  const [showDerivativeWorks, setShowDerivativeWorks] = useState(false)
  const [paperSimilarities, setPaperSimilarities] = useState({})
  const [keywordClusters, setKeywordClusters] = useState(null)
  const [categoryColors, setCategoryColors] = useState(new Map())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadNetworkData()
  }, [])

  useEffect(() => {
    if (paperNodes.length > 0 && chartRef.current) {
      initChart()
    }
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [paperNodes, relations, layoutMode, isActive, clickedPaperId, paperSimilarities, keywordClusters, categoryColors])

  const loadNetworkData = async () => {
    try {
      const [metadata, similarities, clusters] = await Promise.all([
        getAttentionNetworkMetadata(),
        getStage9PaperSimilarities(),
        getStage9KeywordClusters()
      ])
      setPaperNodes(metadata.paper_nodes || [])
      setRelations(metadata.relations || [])
      setPriorWorks(metadata.prior_works || [])
      setDerivativeWorks(metadata.derivative_works || [])
      setPaperSimilarities(similarities)
      setKeywordClusters(clusters)
      
      // 收集所有不同的关系分类并分配颜色
      const categories = new Set()
      metadata.relations?.forEach(rel => {
        if (rel['分类']) {
          categories.add(rel['分类'])
        }
      })
      
      // 为每种分类分配颜色
      const colorPalette = [
        'rgba(255, 215, 0, 0.8)',      // 金色
        'rgba(100, 200, 255, 0.8)',    // 蓝色
        'rgba(100, 255, 100, 0.8)',    // 绿色
        'rgba(255, 200, 100, 0.8)',    // 橙色
        'rgba(200, 100, 255, 0.8)',    // 紫色
        'rgba(255, 100, 100, 0.8)',    // 红色
        'rgba(100, 255, 255, 0.8)',    // 青色
        'rgba(255, 150, 200, 0.8)',    // 粉色
        'rgba(150, 200, 255, 0.8)',    // 浅蓝
        'rgba(255, 255, 100, 0.8)'     // 黄色
      ]
      
      const categoryColorMap = new Map()
      Array.from(categories).sort().forEach((category, idx) => {
        categoryColorMap.set(category, colorPalette[idx % colorPalette.length])
      })
      setCategoryColors(categoryColorMap)
      
      setLoading(false)
    } catch (error) {
      console.error('加载网络数据失败:', error)
      setLoading(false)
    }
  }

  const initChart = () => {
    if (!chartRef.current || paperNodes.length === 0) return

    // 清理旧实例
    if (chartInstance.current) {
      chartInstance.current.dispose()
    }

    // 初始化图表
    chartInstance.current = echarts.init(chartRef.current)

    // 构建节点和边的映射
    const nodeMap = new Map()

    // 添加所有论文节点
    paperNodes.forEach(node => {
      const nodeData = {
        id: node.paper_id,
        name: node.title || `Paper ${node.paper_id}`,
        value: node.n_citation || 0,
        year: node.year || 0,
        category: node.is_core ? 'core' : 'normal',
        first_author_lastname: node.first_author_lastname || '',
        authors: node.authors || [],
        keywords: node.keywords || [],
        venue: node.venue || '',
        ...node // 保留所有原始数据
      }
      nodeMap.set(node.paper_id, nodeData)
    })

    // 构建标题到paper_id的映射
    const titleToIdMap = new Map()
    paperNodes.forEach(node => {
      if (node.title) {
        titleToIdMap.set(node.title, node.paper_id)
      }
    })

    // 使用从数据中收集的分类颜色映射
    const categoryColorMap = categoryColors.size > 0 ? categoryColors : new Map()

    // 处理关系边（从relations.xlsx）
    const edgeMap = new Map() // 用于存储边的类型和颜色
    const links = []
    
    relations.forEach(relation => {
      // 从relations数据中获取：引用方论文（source）、被引用方论文（target）、分类（type）
      const sourceTitle = relation['引用方论文'] || relation.source || relation.source_title
      const targetTitle = relation['被引用方论文'] || relation.target || relation.target_title
      const category = relation['分类'] || relation.category || relation.type || '其他关系'
      
      // 通过标题找到对应的paper_id
      const sourceId = titleToIdMap.get(sourceTitle)
      const targetId = titleToIdMap.get(targetTitle)
      
      if (sourceId && targetId && nodeMap.has(sourceId) && nodeMap.has(targetId)) {
        const edgeKey = `${sourceId}-${targetId}`
        if (!edgeMap.has(edgeKey)) {
          const edgeColor = categoryColorMap.get(category) || 'rgba(150, 150, 150, 0.6)'
          edgeMap.set(edgeKey, {
            source: sourceId,
            target: targetId,
            type: category,
            color: relation.color || edgeColor
          })
          links.push({
            source: sourceId,
            target: targetId,
            value: 1,
            type: category
          })
        }
      }
    })

    // 转换为数组
    const nodes = Array.from(nodeMap.values())
    
    // 获取核心论文ID
    const corePaper = paperNodes.find(node => node.is_core) || paperNodes[0]
    const corePaperId = corePaper?.paper_id
    
    // 根据布局模式计算节点位置
    let nodePositions = {}
    if (layoutMode === 'embedding' && paperSimilarities && Object.keys(paperSimilarities).length > 0) {
      // 相似度布局：使用Stage9的相似度数据
      nodePositions = computeEmbeddingLayout(nodes, paperSimilarities, corePaperId)
    } else if (layoutMode === 'keyword' && keywordClusters) {
      // 关键词布局：使用Stage9的关键词聚类数据
      nodePositions = computeKeywordLayout(nodes, keywordClusters, paperNodes)
    }
    // force布局不需要预设位置，由ECharts自动计算

    // 年份颜色映射（深蓝→浅蓝）
    const getYearColor = (year) => {
      if (!year || year < 2010) return '#1a237e' // 深蓝
      if (year < 2015) return '#283593'
      if (year < 2017) return '#3949ab'
      if (year < 2019) return '#5c6bc0'
      if (year < 2021) return '#7986cb'
      if (year < 2023) return '#9fa8da'
      return '#c5cae9' // 浅蓝
    }

    // 节点大小映射（基于被引量）- 增大节点以完整显示文字
    const maxCitation = Math.max(...nodes.map(n => n.value), 1)
    const getNodeSize = (citation) => {
      if (citation === 0) return 50 // 最小节点大小增大
      const size = 50 + (citation / maxCitation) * 80 // 增大节点尺寸范围
      return Math.min(size, 130) // 最大节点大小增大
    }

    // 关系类型颜色映射
    const getRelationColor = (type) => {
      const colorMap = {
        'citation': 'rgba(100, 200, 255, 0.8)',
        'coauthor': 'rgba(100, 255, 100, 0.8)',
        'similar': 'rgba(255, 200, 100, 0.8)',
        'topic': 'rgba(200, 100, 255, 0.8)',
        'default': 'rgba(150, 150, 150, 0.6)'
      }
      return colorMap[type] || colorMap.default
    }

    // 构建ECharts graph数据
    const graphData = {
      nodes: nodes.map(node => {
        const pos = nodePositions[node.id]
        // 节点标签：显示第一作者姓氏和年份
        const nodeLabel = node.first_author_lastname && node.year 
          ? `${node.first_author_lastname}(${node.year})`
          : node.name.length > 20 ? node.name.substring(0, 20) + '...' : node.name
        
        return {
          id: node.id,
          name: node.name,
          value: node.value,
          symbolSize: node.category === 'core' ? 120 : getNodeSize(node.value),
          x: pos?.x,
          y: pos?.y,
          itemStyle: {
            color: node.category === 'core' ? '#FFD700' : getYearColor(node.year),
            borderColor: node.category === 'core' ? '#FFA500' : '#fff',
            borderWidth: node.category === 'core' ? 3 : 1
          },
          label: {
            show: true // 始终显示标签，formatter在series中统一处理
          },
          category: node.category,
          year: node.year,
          citation: node.value,
          // 保存完整信息用于tooltip
          paperData: node
        }
      }),
      links: links.map(link => {
        const edgeInfo = edgeMap.get(`${link.source}-${link.target}`)
        const edgeColor = edgeInfo?.color || categoryColorMap.get(link.type) || 'rgba(150, 150, 150, 0.6)'
        
        return {
          source: link.source,
          target: link.target,
          value: link.value,
          lineStyle: {
            width: 2,
            color: edgeColor,
            curveness: 0.2
          }
          // 不使用箭头，直接用线
        }
      })
    }

    const option = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        triggerOn: 'mousemove',
        formatter: (params) => {
          if (params.dataType === 'node') {
            // params.data 就是节点数据，直接访问
            const node = params.data
            if (!node) return ''
            return `
              <div style="padding: 20px; max-width: 800px; min-width: 700px; line-height: 1.8; word-wrap: break-word; overflow-wrap: break-word;">
                <div style="font-weight: bold; margin-bottom: 12px; color: #FFD700; font-size: 18px; word-wrap: break-word;">${node.name}</div>
                <div style="margin-bottom: 10px; font-size: 14px;">年份: ${node.year || 'N/A'}</div>
                <div style="margin-bottom: 10px; font-size: 14px;">被引量: ${node.value || 0}</div>
                ${node.venue ? `<div style="margin-bottom: 10px; font-size: 14px; word-wrap: break-word; overflow-wrap: break-word;">期刊/会议: ${node.venue}</div>` : ''}
                ${node.authors && node.authors.length > 0 
                  ? `<div style="margin-bottom: 10px; font-size: 14px; word-wrap: break-word;">作者: ${node.authors.slice(0, 5).join(', ')}${node.authors.length > 5 ? '...' : ''}</div>` 
                  : ''}
                ${node.keywords && node.keywords.length > 0 
                  ? `<div style="margin-bottom: 10px; font-size: 14px; word-wrap: break-word; overflow-wrap: break-word;">关键词: ${node.keywords.slice(0, 8).join(', ')}${node.keywords.length > 8 ? '...' : ''}</div>` 
                  : ''}
              </div>
            `
          }
          return ''
        }
      },
      series: [{
        type: 'graph',
        layout: layoutMode === 'force' ? 'force' : 'none',
        data: graphData.nodes,
        links: graphData.links,
        categories: [
          { name: 'core' },
          { name: 'normal' }
        ],
        roam: isActive,
        focusNodeAdjacency: true,
        label: {
          show: true, // 始终显示标签
          position: 'inside', // 节点中央显示
          formatter: (params) => {
            // params.data 就是节点数据，直接访问
            const node = params.data
            if (node && node.first_author_lastname && node.year) {
              return `${node.first_author_lastname}(${node.year})`
            }
            // 如果没有first_author_lastname，使用标题
            const title = node.name || params.name || ''
            return title.length > 15 ? title.substring(0, 15) + '...' : title
          },
          fontSize: isActive ? 12 : 10,
          fontWeight: 'bold',
          color: '#fff'
        },
        labelLayout: {
          hideOverlap: false // 允许重叠，因为标签在节点内部
        },
        lineStyle: {
          color: 'source',
          curveness: 0.2,
          width: 1.5
        },
        emphasis: {
          focus: 'adjacency',
          lineStyle: {
            width: 3
          },
          itemStyle: {
            shadowBlur: 20,
            shadowColor: 'rgba(255, 215, 0, 0.8)'
          }
        },
        force: {
          initLayout: layoutMode === 'force' ? 'circular' : undefined,
          repulsion: isActive ? 300 : 150,
          gravity: 0.15,
          edgeLength: isActive ? 200 : 120,
          layoutAnimation: true
        }
      }],
      grid: {
        left: isActive ? '10%' : '5%',
        right: isActive ? '10%' : '5%',
        top: isActive ? '15%' : '10%',
        bottom: isActive ? '10%' : '5%'
      }
    }

    chartInstance.current.setOption(option, true)

    // 鼠标事件：显示tooltip
    chartInstance.current.on('mouseover', (params) => {
      if (params.dataType === 'node') {
        setHoveredPaperId(params.data.id)
      }
    })

    chartInstance.current.on('mouseout', (params) => {
      if (params.dataType === 'node') {
        setHoveredPaperId(null)
      }
    })

    // 点击事件：显示/隐藏信息卡
    chartInstance.current.on('click', (params) => {
      if (params.dataType === 'node') {
        const paperId = params.data.id
        if (clickedPaperId === paperId) {
          // 如果点击的是已选中的节点，则取消选择
          setClickedPaperId(null)
        } else {
          // 否则选中新节点
          setClickedPaperId(paperId)
        }
      }
    })

    // 响应式调整
    const handleResize = () => {
      if (chartInstance.current) {
        chartInstance.current.resize()
      }
    }
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }

  // 计算相似度布局位置
  const computeEmbeddingLayout = (nodes, similarities, corePaperId) => {
    const positions = {}
    const centerX = 0
    const centerY = 0
    const maxRadius = 300

    // 核心论文在中心
    if (corePaperId) {
      positions[corePaperId] = { x: centerX, y: centerY }
    }

    // 其他论文按相似度排列
    nodes.forEach(node => {
      if (node.id === corePaperId) return

      // Stage9的相似度数据格式：{ paper_id: [{ paper_id: '...', similarity: 0.8 }, ...] }
      const sims = similarities[corePaperId] || similarities[node.id] || []
      const simData = Array.isArray(sims) 
        ? sims.find(s => s.paper_id === node.id || (s.paper_id === corePaperId && node.id !== corePaperId))
        : null
      
      if (simData && simData.similarity) {
        // 相似度越高，距离中心越近
        const radius = maxRadius * (1 - simData.similarity)
        const angle = Math.random() * Math.PI * 2 // 随机角度
        positions[node.id] = {
          x: centerX + radius * Math.cos(angle),
          y: centerY + radius * Math.sin(angle)
        }
      } else {
        // 没有相似度数据，随机位置
        const radius = maxRadius * 0.8
        const angle = Math.random() * Math.PI * 2
        positions[node.id] = {
          x: centerX + radius * Math.cos(angle),
          y: centerY + radius * Math.sin(angle)
        }
      }
    })

    return positions
  }

  // 计算关键词布局位置（使用Stage9的关键词聚类数据）
  const computeKeywordLayout = (nodes, clusters, paperNodesList) => {
    const positions = {}
    const centerX = 0
    const centerY = 0
    const clusterMap = new Map()

    // 构建论文到聚类的映射（使用Stage9的keyword_clusters格式）
    if (clusters && Array.isArray(clusters)) {
      clusters.forEach((cluster, clusterIdx) => {
        if (cluster.papers && Array.isArray(cluster.papers)) {
          cluster.papers.forEach(paperId => {
            if (!clusterMap.has(paperId)) {
              clusterMap.set(paperId, clusterIdx)
            }
          })
        }
      })
    }

    // 按聚类分组布局
    const clusterGroups = new Map()
    nodes.forEach(node => {
      const clusterId = clusterMap.get(node.id) ?? -1
      if (!clusterGroups.has(clusterId)) {
        clusterGroups.set(clusterId, [])
      }
      clusterGroups.get(clusterId).push(node)
    })

    // 为每个聚类分配一个扇形区域
    const clusterCount = clusterGroups.size
    clusterGroups.forEach((groupNodes, clusterId) => {
      const angleStart = (clusterId / clusterCount) * Math.PI * 2
      const angleEnd = ((clusterId + 1) / clusterCount) * Math.PI * 2
      const radius = 200

      groupNodes.forEach((node, idx) => {
        const angle = angleStart + (angleEnd - angleStart) * (idx / groupNodes.length)
        const r = radius * (0.5 + Math.random() * 0.5)
        positions[node.id] = {
          x: centerX + r * Math.cos(angle),
          y: centerY + r * Math.sin(angle)
        }
      })
    })

    return positions
  }

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100%',
        color: '#87CEEB'
      }}>
        加载网络数据中...
      </div>
    )
  }

  const hoveredPaper = hoveredPaperId ? paperNodes.find(p => p.paper_id === hoveredPaperId) : null

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {/* 控制面板 */}
      <div style={{
        position: 'absolute',
        top: 10,
        left: 10,
        zIndex: 100,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        background: 'rgba(6, 18, 35, 0.85)',
        padding: '12px',
        borderRadius: '8px',
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(135, 206, 235, 0.3)'
      }}>
        {/* 布局切换 */}
        <div>
          <div style={{ fontSize: '12px', color: '#87CEEB', marginBottom: '5px', fontWeight: 'bold' }}>布局方式</div>
          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
            {[
              { key: 'force', label: '力导向' },
              { key: 'embedding', label: '相似度' },
              { key: 'keyword', label: '关键词' }
            ].map(mode => (
              <button
                key={mode.key}
                onClick={() => setLayoutMode(mode.key)}
                style={{
                  padding: '6px 12px',
                  fontSize: '11px',
                  background: layoutMode === mode.key ? '#4A90E2' : 'rgba(74, 144, 226, 0.3)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  transition: 'all 0.3s'
                }}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 右侧悬浮窗按钮 */}
      <div style={{
        position: 'absolute',
        top: 10,
        right: 10,
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        gap: 10
      }}>
        {/* 先验工作按钮 */}
        <button
          onClick={() => {
            setShowPriorWorks(!showPriorWorks)
            setShowDerivativeWorks(false) // 关闭另一个
          }}
          style={{
            padding: '8px 16px',
            fontSize: '12px',
            background: showPriorWorks ? '#4A90E2' : 'rgba(74, 144, 226, 0.3)',
            color: '#fff',
            border: '1px solid rgba(135, 206, 235, 0.3)',
            borderRadius: '6px',
            cursor: 'pointer',
            transition: 'all 0.3s',
            whiteSpace: 'nowrap',
            backdropFilter: 'blur(10px)'
          }}
        >
          先验工作 ({priorWorks.length})
        </button>

        {/* 衍生工作按钮 */}
        <button
          onClick={() => {
            setShowDerivativeWorks(!showDerivativeWorks)
            setShowPriorWorks(false) // 关闭另一个
          }}
          style={{
            padding: '8px 16px',
            fontSize: '12px',
            background: showDerivativeWorks ? '#4A90E2' : 'rgba(74, 144, 226, 0.3)',
            color: '#fff',
            border: '1px solid rgba(135, 206, 235, 0.3)',
            borderRadius: '6px',
            cursor: 'pointer',
            transition: 'all 0.3s',
            whiteSpace: 'nowrap',
            backdropFilter: 'blur(10px)'
          }}
        >
          衍生工作 ({derivativeWorks.length})
        </button>
      </div>

      {/* 先验工作悬浮窗 */}
      {showPriorWorks && (
        <div style={{
          position: 'absolute',
          top: 70,
          right: 10,
          width: isActive ? '400px' : '300px',
          maxHeight: isActive ? '600px' : '400px',
          background: 'rgba(6, 18, 35, 0.95)',
          border: '1px solid rgba(135, 206, 235, 0.3)',
          borderRadius: '8px',
          padding: '15px',
          zIndex: 1500,
          overflowY: 'auto',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)'
        }}>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            marginBottom: '15px',
            borderBottom: '1px solid rgba(135, 206, 235, 0.3)',
            paddingBottom: '10px'
          }}>
            <h3 style={{ margin: 0, color: '#87CEEB', fontSize: '16px' }}>先验工作</h3>
            <button
              onClick={() => setShowPriorWorks(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#87CEEB',
                fontSize: '20px',
                cursor: 'pointer',
                padding: '0 5px'
              }}
            >
              ×
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {priorWorks.length > 0 ? (
              priorWorks.map((work, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '10px',
                    background: 'rgba(135, 206, 235, 0.1)',
                    borderRadius: '6px',
                    border: '1px solid rgba(135, 206, 235, 0.2)',
                    fontSize: '12px',
                    color: '#fff',
                    lineHeight: '1.6'
                  }}
                >
                  {Object.entries(work).map(([key, value]) => (
                    <div key={key} style={{ marginBottom: '5px' }}>
                      <span style={{ color: '#87CEEB', fontWeight: 'bold' }}>{key}:</span>{' '}
                      <span>{String(value || 'N/A')}</span>
                    </div>
                  ))}
                </div>
              ))
            ) : (
              <div style={{ color: 'rgba(135, 206, 235, 0.5)', textAlign: 'center', padding: '20px' }}>
                暂无先验工作数据
              </div>
            )}
          </div>
        </div>
      )}

      {/* 衍生工作悬浮窗 */}
      {showDerivativeWorks && (
        <div style={{
          position: 'absolute',
          top: 70,
          right: 10,
          width: isActive ? '400px' : '300px',
          maxHeight: isActive ? '600px' : '400px',
          background: 'rgba(6, 18, 35, 0.95)',
          border: '1px solid rgba(135, 206, 235, 0.3)',
          borderRadius: '8px',
          padding: '15px',
          zIndex: 1500,
          overflowY: 'auto',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)'
        }}>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            marginBottom: '15px',
            borderBottom: '1px solid rgba(135, 206, 235, 0.3)',
            paddingBottom: '10px'
          }}>
            <h3 style={{ margin: 0, color: '#87CEEB', fontSize: '16px' }}>衍生工作</h3>
            <button
              onClick={() => setShowDerivativeWorks(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#87CEEB',
                fontSize: '20px',
                cursor: 'pointer',
                padding: '0 5px'
              }}
            >
              ×
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {derivativeWorks.length > 0 ? (
              derivativeWorks.map((work, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '10px',
                    background: 'rgba(135, 206, 235, 0.1)',
                    borderRadius: '6px',
                    border: '1px solid rgba(135, 206, 235, 0.2)',
                    fontSize: '12px',
                    color: '#fff',
                    lineHeight: '1.6'
                  }}
                >
                  {Object.entries(work).map(([key, value]) => (
                    <div key={key} style={{ marginBottom: '5px' }}>
                      <span style={{ color: '#87CEEB', fontWeight: 'bold' }}>{key}:</span>{' '}
                      <span>{String(value || 'N/A')}</span>
                    </div>
                  ))}
                </div>
              ))
            ) : (
              <div style={{ color: 'rgba(135, 206, 235, 0.5)', textAlign: 'center', padding: '20px' }}>
                暂无衍生工作数据
              </div>
            )}
          </div>
        </div>
      )}

      {/* 图表容器 */}
      <div ref={chartRef} style={{ width: '100%', height: '100%' }} />

      {/* 论文信息卡（点击节点显示，固定在左下角） */}
      {clickedPaperId && (() => {
        const clickedPaper = paperNodes.find(p => p.paper_id === clickedPaperId)
        return clickedPaper ? (
          <div style={{
            position: 'absolute',
            bottom: 20,
            left: 20,
            zIndex: 2000,
            width: isActive ? '500px' : '400px',
            maxHeight: isActive ? '700px' : '600px',
            pointerEvents: 'auto'
          }}>
            <CorePaperInfoCard paper={clickedPaper} isActive={isActive} />
          </div>
        ) : null
      })()}

      {/* 右下角关系分类图例 */}
      {categoryColors.size > 0 && isActive && (
        <div style={{
          position: 'absolute',
          bottom: 20,
          right: 10,
          background: 'rgba(6, 18, 35, 0.95)',
          border: '1px solid rgba(135, 206, 235, 0.3)',
          borderRadius: '8px',
          padding: '15px',
          zIndex: 1000,
          backdropFilter: 'blur(10px)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
          maxWidth: isActive ? '350px' : '280px',
          maxHeight: isActive ? '500px' : '400px',
          overflowY: 'auto'
        }}>
          <div style={{
            fontSize: '14px',
            color: '#87CEEB',
            fontWeight: 'bold',
            marginBottom: '12px',
            borderBottom: '1px solid rgba(135, 206, 235, 0.3)',
            paddingBottom: '8px'
          }}>
            关系分类
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {Array.from(categoryColors.entries()).map(([category, color]) => (
              <div
                key={category}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  fontSize: '12px',
                  color: '#fff',
                  lineHeight: '1.4'
                }}
              >
                <div
                  style={{
                    width: '16px',
                    height: '3px',
                    backgroundColor: color,
                    flexShrink: 0
                  }}
                />
                <span style={{ wordBreak: 'break-word' }}>{category}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default CoreNetwork3D
