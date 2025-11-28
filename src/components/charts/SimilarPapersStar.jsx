import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getStage9PaperNodes, getStage9PaperSimilarities, getSimilarPaperDetails } from '../../services/dataService'

const SimilarPapersStar = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [networkData, setNetworkData] = useState(null)
  const [similarities, setSimilarities] = useState(null)
  const [paperDetails, setPaperDetails] = useState(null)

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (networkData && similarities && paperDetails && chartRef.current) {
      initChart()
    }
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [networkData, similarities, paperDetails, isActive])

  const loadData = async () => {
    try {
      const [papers, simData, details] = await Promise.all([
        getStage9PaperNodes(),
        getStage9PaperSimilarities(),
        getSimilarPaperDetails()
      ])
      setNetworkData({ paperNodes: papers })
      setSimilarities(simData)
      setPaperDetails(details)
    } catch (error) {
      console.error('加载相似论文数据失败:', error)
    }
  }

  const initChart = () => {
    if (!chartRef.current || !networkData || !similarities || !paperDetails) return

    if (chartInstance.current) {
      chartInstance.current.dispose()
    }

    chartInstance.current = echarts.init(chartRef.current)

    // 获取核心论文ID
    const paperNodes = networkData.paperNodes || networkData.paper_nodes || []
    const corePaperNode = paperNodes.find(node => node.is_core) || paperNodes.find(node => 
      node.arxiv_id === '1706.03762' || node.title?.toLowerCase().includes('attention is all you need')
    )
    const corePaperId = corePaperNode?.paper_id || corePaperNode?.semantic_scholar_id

    if (!corePaperId) {
      chartInstance.current.setOption({
        backgroundColor: 'transparent',
        title: {
          text: '未找到核心论文',
          left: 'center',
          top: 'middle',
          textStyle: { color: '#87CEEB' }
        }
      })
      return
    }

    // 获取核心论文的相似论文
    // v3数据格式：similarities[paper_id] 是数组，每个元素有 {paper_id, similarity}
    const coreSimilarities = similarities[corePaperId] || []
    if (coreSimilarities.length === 0) {
      chartInstance.current.setOption({
        backgroundColor: 'transparent',
        title: {
          text: '暂无相似论文数据',
          left: 'center',
          top: 'middle',
          textStyle: { color: '#87CEEB' }
        }
      })
      return
    }

    // 限制相似论文数量
    const maxPapers = isActive ? 50 : 20
    const topSimilar = Array.isArray(coreSimilarities)
      ? coreSimilarities
          .sort((a, b) => (b.similarity || 0) - (a.similarity || 0))
          .slice(0, maxPapers)
      : []

    // 构建3D星图数据（2D模拟）
    // 核心论文为恒星（中心），相似论文为行星（按轨道半径、旋转速度、亮度）
    const nodes = []
    const links = []

    // 核心论文节点（恒星）
    nodes.push({
      id: corePaperId,
      name: corePaperNode.title || 'Attention Is All You Need',
      value: corePaperNode.n_citation || 0,
      category: 'core',
      symbolSize: 50,
      itemStyle: {
        color: '#FFD700',
        borderColor: '#FFA500',
        borderWidth: 3
      },
      x: 0,
      y: 0
    })

    // 相似论文节点（行星）
    // 注意：相似论文可能不在paperNodes中（从原始数据检索的），需要创建虚拟节点
    const maxSimilarity = Math.max(...topSimilar.map(s => s.similarity || 0), 0.1)
    const maxCitation = Math.max(...topSimilar.map(s => {
      const paper = paperNodes.find(p => 
        p.paper_id === s.paper_id || 
        p.semantic_scholar_id === s.paper_id
      )
      return paper?.n_citation || 0
    }), 1)

    // 按相似度分组到不同轨道平面
    const orbitGroups = {}
    topSimilar.forEach((sim, index) => {
      const similarity = sim.similarity || 0
      const orbitLevel = Math.floor(similarity * 5) // 0-4轨道
      if (!orbitGroups[orbitLevel]) {
        orbitGroups[orbitLevel] = []
      }
      orbitGroups[orbitLevel].push({ ...sim, index })
    })

    Object.keys(orbitGroups).forEach(orbitLevel => {
      const papers = orbitGroups[orbitLevel]
      const orbitRadius = 50 + parseInt(orbitLevel) * 30
      const orbitPlane = (parseInt(orbitLevel) % 2) * 20 - 10 // 两个轨道平面

      papers.forEach((sim, idx) => {
        // v3数据格式：sim.paper_id
        // 相似论文可能不在paperNodes中，需要创建虚拟节点
        let paper = paperNodes.find(p => 
          p.paper_id === sim.paper_id || 
          p.semantic_scholar_id === sim.paper_id
        )
        
        // 如果找不到，尝试从详细信息中获取
        if (!paper) {
          const detail = paperDetails[sim.paper_id]
          if (detail) {
            paper = {
              paper_id: sim.paper_id,
              title: detail.title || `Similar Paper ${sim.paper_id.substring(0, 8)}...`,
              authors: detail.authors || [],
              n_citation: detail.n_citation || 0,
              year: detail.year || 0,
              venue: detail.venue || '',
              keywords: detail.keywords || []
            }
          } else {
            // 如果详细信息也没有，创建虚拟节点
            paper = {
              paper_id: sim.paper_id,
              title: `Similar Paper ${sim.paper_id.substring(0, 8)}...`,
              authors: [],
              n_citation: 0,
              year: 0
            }
          }
        }

        const angle = (idx / papers.length) * Math.PI * 2
        const similarity = sim.similarity || 0
        const citation = paper.n_citation || 0

        // 轨道半径：按相似度映射
        const radius = orbitRadius + (similarity / maxSimilarity) * 20
        // 亮度：按被引量映射
        const brightness = citation / maxCitation

        const node = {
          id: sim.paper_id,
          name: (paper.title || `Paper ${sim.paper_id}`).substring(0, 30) + '...',
          value: citation,
          category: 'similar',
          symbolSize: 10 + similarity * 20,
          itemStyle: {
            color: `rgba(135, 206, 235, ${0.5 + brightness * 0.5})`,
            borderColor: '#87CEEB',
            borderWidth: 1
          },
          x: Math.cos(angle) * radius,
          y: Math.sin(angle) * radius,
          z: orbitPlane,
          similarity: similarity,
          year: paper.year || 0,
          citation: citation,
          // 保存完整信息用于tooltip
          paperData: paper
        }
        nodes.push(node)

        // 连接到核心论文
        links.push({
          source: corePaperId,
          target: sim.paper_id,
          value: similarity,
          lineStyle: {
            width: Math.max(1, similarity * 3),
            color: `rgba(135, 206, 235, ${0.3 + similarity * 0.4})`,
            curveness: 0.5
          }
        })
      })
    })

    const option = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        formatter: (params) => {
          if (params.dataType === 'node') {
            const node = params.data
            const paper = node.paperData || {}
            const authors = paper.authors || []
            const authorsText = authors.length > 0 
              ? (authors.slice(0, 3).join(', ') + (authors.length > 3 ? '...' : ''))
              : '未知作者'
            
            return `
              <div style="padding: 10px; max-width: 400px;">
                <div style="font-weight: bold; margin-bottom: 8px; font-size: 14px;">${paper.title || node.name}</div>
                <div style="margin-bottom: 6px; font-size: 12px; color: #87CEEB;">作者: ${authorsText}</div>
                ${node.similarity !== undefined ? `<div style="margin-bottom: 4px; font-size: 12px;">相似度: ${(node.similarity * 100).toFixed(1)}%</div>` : ''}
                ${node.citation !== undefined ? `<div style="margin-bottom: 4px; font-size: 12px;">被引量: ${node.citation}</div>` : ''}
                ${node.year ? `<div style="margin-bottom: 4px; font-size: 12px;">年份: ${node.year}</div>` : ''}
                ${paper.venue ? `<div style="margin-bottom: 4px; font-size: 12px;">期刊/会议: ${paper.venue}</div>` : ''}
              </div>
            `
          }
          return ''
        }
      },
      grid: {
        left: '10%',
        right: '10%',
        top: '15%',
        bottom: '15%'
      },
      series: [{
        type: 'graph',
        layout: 'force',
        data: nodes,
        links: links,
        roam: isActive,
        focusNodeAdjacency: true,
        label: {
          show: isActive,
          position: 'right',
          formatter: '{b}',
          fontSize: 9
        },
        labelLayout: {
          hideOverlap: true
        },
        lineStyle: {
          color: 'source',
          curveness: 0.3,
          width: 1
        },
        emphasis: {
          focus: 'adjacency',
          lineStyle: {
            width: 3
          }
        },
        force: {
          initLayout: 'circular',
          repulsion: isActive ? 400 : 200,
          gravity: 0.1,
          edgeLength: isActive ? 200 : 120,
          layoutAnimation: true
        }
      }]
    }

    chartInstance.current.setOption(option, true)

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

  if (!networkData || !similarities || !paperDetails) {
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

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div 
        ref={chartRef} 
        style={{ 
          width: '100%', 
          height: isActive ? 'calc(100vh - 250px)' : '100%',
          minHeight: isActive ? '600px' : '250px',
          maxHeight: isActive ? '800px' : '280px'
        }} 
      />
    </div>
  )
}

export default SimilarPapersStar

