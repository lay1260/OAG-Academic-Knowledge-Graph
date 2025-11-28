import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getStage9PaperNodes, getStage9CoauthorEdges } from '../../services/dataService'

const AuthorCoauthorDandelion = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [networkData, setNetworkData] = useState(null)
  const [authorData, setAuthorData] = useState(null)
  const [selectedAuthor, setSelectedAuthor] = useState(null) // 选中的作者信息

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (networkData && authorData && chartRef.current) {
      initChart()
    }
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [networkData, authorData, isActive])

  const loadData = async () => {
    try {
      const [papers, coauthorEdges] = await Promise.all([
        getStage9PaperNodes(),
        getStage9CoauthorEdges()
      ])
      // papers是数组，直接使用
      setNetworkData({ paperNodes: papers || [] })
      // v3数据格式：edges数组，每个元素有source, target, weight, papers
      // 转换为组件期望的格式
      const formattedEdges = (coauthorEdges || []).map(edge => ({
        authors: [edge.source, edge.target],
        weight: edge.weight || 1,
        papers: edge.papers || []
      }))
      setAuthorData({ coauthorEdges: formattedEdges })
    } catch (error) {
      console.error('加载作者数据失败:', error)
      setNetworkData({ paperNodes: [] })
      setAuthorData({ coauthorEdges: [] })
    }
  }

  const initChart = () => {
    if (!chartRef.current || !networkData || !authorData) return

    if (chartInstance.current) {
      chartInstance.current.dispose()
    }

    chartInstance.current = echarts.init(chartRef.current)

    // 从论文中提取作者信息
    const paperNodes = networkData.paperNodes || networkData.paper_nodes || []
    if (paperNodes.length === 0) {
      chartInstance.current.setOption({
        backgroundColor: 'transparent',
        title: {
          text: '暂无作者数据',
          left: 'center',
          top: 'middle',
          textStyle: { color: '#87CEEB' }
        }
      })
      return
    }

    // 构建作者网络
    const authorMap = new Map()
    const coauthorMap = new Map()
    const authorPaperMap = new Map() // author -> papers

    // 从论文中提取作者
    paperNodes.forEach(paper => {
      const authors = paper.authors || []
      authors.forEach(authorName => {
        if (!authorMap.has(authorName)) {
          authorMap.set(authorName, {
            id: authorName,
            name: authorName,
            citation: 0,
            org: '',
            level: paper.is_core ? 0 : 1, // 核心论文的作者是核心作者
            papers: []
          })
          authorPaperMap.set(authorName, [])
        }
        authorPaperMap.get(authorName).push(paper)
        const author = authorMap.get(authorName)
        author.citation += paper.n_citation || 0
      })
    })

    // 构建合著关系
    const coauthorEdges = authorData.coauthorEdges || []
    coauthorEdges.forEach(edge => {
      const authors = edge.authors || []
      const weight = edge.weight || 1
      
      // 为每对作者创建边
      for (let i = 0; i < authors.length; i++) {
        for (let j = i + 1; j < authors.length; j++) {
          const authorA = authors[i]
          const authorB = authors[j]
          
          if (authorMap.has(authorA) && authorMap.has(authorB)) {
            const key = `${authorA}-${authorB}`
            if (!coauthorMap.has(key)) {
              coauthorMap.set(key, { source: authorA, target: authorB, weight })
            } else {
              coauthorMap.get(key).weight += weight
            }
          }
        }
      }
    })

    // 限制节点数量（性能优化）
    const maxNodes = isActive ? 100 : 30
    const sortedAuthors = Array.from(authorMap.values()).sort((a, b) => {
      if (a.level !== b.level) return a.level - b.level
      return b.citation - a.citation
    })
    const selectedAuthors = sortedAuthors.slice(0, maxNodes)
    const selectedAuthorIds = new Set(selectedAuthors.map(a => a.id))

    console.log('选中的作者:', {
      total: selectedAuthors.length,
      authors: selectedAuthors.map(a => a.name).slice(0, 10)
    })

    // 过滤边
    const filteredEdges = Array.from(coauthorMap.values()).filter(edge =>
      selectedAuthorIds.has(edge.source) && selectedAuthorIds.has(edge.target)
    )
    
    console.log('过滤后的边数量:', filteredEdges.length)
    
    // 找到核心作者（level=0或合著边数最多的作者）
    const coreAuthor = selectedAuthors.find(a => a.level === 0) || 
      selectedAuthors.reduce((max, author) => {
        const authorEdges = filteredEdges.filter(e => 
          e.source === author.id || e.target === author.id
        ).length
        const maxEdges = filteredEdges.filter(e => 
          e.source === max.id || e.target === max.id
        ).length
        return authorEdges > maxEdges ? author : max
      }, selectedAuthors[0])
    
    console.log('核心作者:', coreAuthor?.name)

    // 机构颜色映射
    const orgColors = {}
    const colors = ['#4285F4', '#EA4335', '#FBBC05', '#34A853', '#FF6D00', '#9C27B0']
    let colorIndex = 0

    // 调试信息
    console.log('构建节点数据:', {
      totalAuthors: selectedAuthors.length,
      coreAuthor: coreAuthor?.name,
      filteredEdgesCount: filteredEdges.length
    })
    
    // 构建节点数据（蒲公英布局：核心作者在中心，合著者按层级放射分布）
    const nodes = selectedAuthors.map(author => {
      // 为每个作者分配一个颜色（基于其论文）
      if (!orgColors[author.id]) {
        orgColors[author.id] = colors[colorIndex % colors.length]
        colorIndex++
      }
      const authorColor = orgColors[author.id]
      
      const maxCitation = Math.max(...selectedAuthors.map(a => a.citation), 1)
      const isCore = author.id === coreAuthor.id
      
      // 计算作者名字长度，优先根据名字长度确定节点大小
      const nameLength = author.name.length
      // 根据名字长度计算最小节点大小（调小节点，每个字符约需要6-8像素）
      const minSizeForName = nameLength * 6 + 30
      
      // 基础节点尺寸（调小）
      const baseSize = isCore
        ? Math.max(60, minSizeForName * 0.8) + (author.citation / maxCitation) * 30  // 核心作者稍大
        : Math.max(30, minSizeForName * 0.5) + (author.citation / maxCitation) * 20  // 其他作者调小
      
      // 确保节点大小足够容纳名字，但不要太大
      const size = Math.min(Math.max(baseSize, minSizeForName * 0.7), isCore ? 100 : 70)

      return {
        id: author.id,
        name: author.name, // 保留完整名字
        value: author.citation,
        symbolSize: size, // 使用计算出的实际大小
        // 暂时不固定核心作者位置，让所有节点自由布局
        // x: isCore ? 0 : undefined,
        // y: isCore ? 0 : undefined,
        // fixed: isCore,
        itemStyle: {
          color: isCore ? '#FFD700' : authorColor,
          opacity: isCore ? 1 : author.level === 1 ? 0.9 : 0.6,
          borderColor: isCore ? '#FFA500' : '#fff',
          borderWidth: isCore ? 3 : 1
        },
        label: {
          show: true, // 始终显示标签
          fontSize: isCore ? 14 : 11, // 调小字体以适应更小的节点
          color: '#fff',
          fontWeight: isCore ? 'bold' : 'normal',
          formatter: (params) => {
            // 根据节点大小和字体大小计算每行字符数
            // 假设每个字符宽度约为字体大小的0.6倍
            const charWidth = (isCore ? 14 : 11) * 0.6
            const nodeRadius = size / 2
            const maxCharsPerLine = Math.floor((nodeRadius * 1.6) / charWidth) // 节点直径的80%用于文字
            if (params.name.length <= maxCharsPerLine) {
              return params.name
            }
            // 长名字换行
            const lines = []
            for (let i = 0; i < params.name.length; i += maxCharsPerLine) {
              lines.push(params.name.substring(i, i + maxCharsPerLine))
            }
            return lines.join('\n')
          },
          // 确保标签在节点内居中显示
          position: 'inside',
          verticalAlign: 'middle',
          textStyle: {
            overflow: 'break',
            width: size * 0.9 // 标签宽度为节点大小的90%
          }
        },
        category: isCore ? 'core' : author.level === 1 ? 'level1' : 'level2',
        authorData: author // 保存完整作者数据用于悬浮窗
      }
    })

    // 构建边数据
    const links = filteredEdges.map(edge => ({
      source: edge.source,
      target: edge.target,
      value: edge.weight,
      lineStyle: {
        width: Math.max(1, Math.min(5, edge.weight / 100)),
        color: 'rgba(135, 206, 235, 0.4)',
        curveness: 0.2
      }
    }))
    
    // 调试信息
    console.log('节点和边数据:', {
      nodesCount: nodes.length,
      linksCount: links.length,
      nodeIds: nodes.map(n => n.id).slice(0, 5),
      nodeSizes: nodes.map(n => n.symbolSize).slice(0, 5),
      hasFixedNodes: nodes.filter(n => n.fixed).length
    })
    
    // 确保至少有一些节点
    if (nodes.length === 0) {
      console.error('没有节点数据！')
      chartInstance.current.setOption({
        backgroundColor: 'transparent',
        title: {
          text: '没有节点数据',
          left: 'center',
          top: 'middle',
          textStyle: { color: '#87CEEB' }
        }
      })
      return
    }

    const option = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        formatter: (params) => {
          if (params.dataType === 'node') {
            const author = selectedAuthors.find(a => a.id === params.data.id)
            const papers = authorPaperMap.get(author.id) || []
            return `
              <div style="padding: 10px;">
                <div style="font-weight: bold;">${author.name}</div>
                <div>总被引量: ${author.citation}</div>
                <div>论文数: ${papers.length}</div>
                <div>层级: ${author.level === 0 ? '核心作者' : author.level === 1 ? '一级合著' : '二级合著'}</div>
              </div>
            `
          }
          return ''
        }
      },
      series: [{
        type: 'graph',
        layout: 'force',
        data: nodes,
        links: links,
        categories: [
          { name: 'core' },
          { name: 'level1' },
          { name: 'level2' }
        ],
        roam: isActive,
        focusNodeAdjacency: true,
        // 限制缩放和拖拽范围，防止节点被推出可视区域
        zoom: isActive ? 1.5 : 1,
        scaleLimit: {
          min: 0.5,
          max: 2
        },
        label: {
          show: isActive,
          position: 'right',
          formatter: '{b}',
          fontSize: 10
        },
        labelLayout: {
          hideOverlap: true
        },
        lineStyle: {
          color: 'source',
          curveness: 0.2,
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
          // 增加排斥力，扩大节点间距离
          repulsion: isActive ? 400 : 300,
          // 降低重力，让节点更分散
          gravity: 0.1,
          // 增加边长度，扩大节点间距离
          edgeLength: isActive ? 250 : 180,
          layoutAnimation: true,
          // 蒲公英布局：核心作者固定在中心
          center: ['50%', '50%'],
          // 适中的摩擦
          friction: 0.8,
          // 冷却因子
          coolingFactor: 0.95,
          // 限制节点移动范围，避免节点消失
          preventOverlap: true,
          // 限制节点在可视区域内
          boundingBox: 'all'
        }
      }]
    }

    chartInstance.current.setOption(option, true)

    // 添加点击事件处理
    chartInstance.current.off('click')
    chartInstance.current.on('click', (params) => {
      if (params.dataType === 'node') {
        const author = params.data.authorData
        if (author) {
          const papers = authorPaperMap.get(author.id) || []
          const coauthorCount = Array.from(coauthorMap.values()).filter(e => 
            e.source === author.id || e.target === author.id
          ).length
          
          setSelectedAuthor({
            name: author.name,
            citation: author.citation,
            paperCount: papers.length,
            coauthorCount: coauthorCount,
            level: author.level === 0 ? '核心作者' : author.level === 1 ? '一级合著' : '二级合著',
            papers: papers.slice(0, 10).map(p => ({
              title: p.title || '未知标题',
              year: p.year || '未知年份',
              citation: p.n_citation || 0
            }))
          })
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
      if (chartInstance.current) {
        chartInstance.current.off('click')
      }
    }
  }

  if (!networkData || !authorData) {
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
      {/* 作者详细信息悬浮窗 */}
      {selectedAuthor && (
        <div
          style={{
            position: 'absolute',
            left: '20px',
            bottom: '20px',
            width: '350px',
            maxHeight: '400px',
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            border: '2px solid #87CEEB',
            borderRadius: '8px',
            padding: '15px',
            color: '#fff',
            fontSize: '13px',
            zIndex: 1000,
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
            overflowY: 'auto',
            backdropFilter: 'blur(10px)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            marginBottom: '10px',
            borderBottom: '1px solid #87CEEB',
            paddingBottom: '8px'
          }}>
            <h3 style={{ 
              margin: 0, 
              color: '#87CEEB', 
              fontSize: '16px',
              fontWeight: 'bold'
            }}>
              {selectedAuthor.name}
            </h3>
            <button
              onClick={() => setSelectedAuthor(null)}
              style={{
                background: 'transparent',
                border: '1px solid #87CEEB',
                color: '#87CEEB',
                borderRadius: '4px',
                padding: '4px 8px',
                cursor: 'pointer',
                fontSize: '12px'
              }}
            >
              关闭
            </button>
          </div>
          
          <div style={{ marginBottom: '12px' }}>
            <div style={{ marginBottom: '6px' }}>
              <span style={{ color: '#87CEEB', fontWeight: 'bold' }}>总被引量:</span>
              <span style={{ marginLeft: '8px' }}>{selectedAuthor.citation.toLocaleString()}</span>
            </div>
            <div style={{ marginBottom: '6px' }}>
              <span style={{ color: '#87CEEB', fontWeight: 'bold' }}>论文数:</span>
              <span style={{ marginLeft: '8px' }}>{selectedAuthor.paperCount}</span>
            </div>
            <div style={{ marginBottom: '6px' }}>
              <span style={{ color: '#87CEEB', fontWeight: 'bold' }}>合著者数:</span>
              <span style={{ marginLeft: '8px' }}>{selectedAuthor.coauthorCount}</span>
            </div>
            <div style={{ marginBottom: '6px' }}>
              <span style={{ color: '#87CEEB', fontWeight: 'bold' }}>层级:</span>
              <span style={{ marginLeft: '8px' }}>{selectedAuthor.level}</span>
            </div>
          </div>
          
          {selectedAuthor.papers.length > 0 && (
            <div>
              <div style={{ 
                color: '#87CEEB', 
                fontWeight: 'bold', 
                marginBottom: '8px',
                borderTop: '1px solid rgba(135, 206, 235, 0.3)',
                paddingTop: '8px'
              }}>
                主要论文:
              </div>
              <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
                {selectedAuthor.papers.map((paper, index) => (
                  <div
                    key={index}
                    style={{
                      marginBottom: '8px',
                      padding: '6px',
                      backgroundColor: 'rgba(135, 206, 235, 0.1)',
                      borderRadius: '4px',
                      fontSize: '12px'
                    }}
                  >
                    <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>
                      {paper.title}
                    </div>
                    <div style={{ color: '#aaa', fontSize: '11px' }}>
                      {paper.year} · 被引 {paper.citation}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default AuthorCoauthorDandelion

