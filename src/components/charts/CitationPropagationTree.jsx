import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getCitationPropagationEnhanced } from '../../services/dataService'
import './Chart.css'

const CitationPropagationTree = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [rootPaperId, setRootPaperId] = useState(null)
  const [levelFilter, setLevelFilter] = useState('all') // 'all', 'level1', 'level2'
  const [availableRoots, setAvailableRoots] = useState([])

  useEffect(() => {
    if (!chartRef.current) return

    const loadData = async () => {
      try {
        const propData = await getCitationPropagationEnhanced()
        
        if (!propData || !propData.nodes || propData.nodes.length === 0) {
          console.warn('引用传播数据为空')
          return
        }
        
        // 设置根节点（默认Top1，支持从available_roots选择）
        const rootId = propData.root_paper_id || propData.nodes[0]?.paper_id
        setRootPaperId(rootId)
        
        // 如果有available_roots，可以用于根节点切换
        if (propData.available_roots && propData.available_roots.length > 0) {
          setAvailableRoots(propData.available_roots)
          console.log(`可用根节点: ${propData.available_roots.length} 个`)
        }
        
        // 渲染图表
        renderChart(propData, rootId, levelFilter)
      } catch (error) {
        console.error('加载引用传播数据失败:', error)
      }
    }
    
    loadData()
    
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [isActive, levelFilter, rootPaperId])

  const renderChart = (propData, rootId, level) => {
    if (!chartRef.current || !propData) return
    
    if (chartInstance.current) {
      chartInstance.current.dispose()
    }
    
    chartInstance.current = echarts.init(chartRef.current)
    
    // 领域颜色映射
    const domainColors = {
      'Computer Science': '#1E88E5',
      'Medicine': '#D32F2F',
      'Physics': '#7B1FA2',
      'Mathematics': '#1976D2',
      'Biology': '#388E3C',
      'Chemistry': '#F57C00',
      'Engineering': '#455A64',
      'Other': '#9E9E9E'
    }
    
    // 过滤节点和边（支持根节点切换）
    let rootNode = propData.nodes.find(n => n.paper_id === rootId)
    
    // 如果找不到根节点，尝试从available_roots中查找
    if (!rootNode && propData.available_roots) {
      const rootInfo = propData.available_roots.find(r => r.paper_id === rootId)
      if (rootInfo) {
        // 创建一个临时根节点
        rootNode = {
          paper_id: rootId,
          level: 0,
          is_root: true,
          domain: rootInfo.domain || 'Computer Science',
          n_citation: rootInfo.n_citation || 0,
          year: null,
          title: rootInfo.title || ''
        }
      }
    }
    
    if (!rootNode) {
      console.warn(`找不到根节点: ${rootId}`)
      return
    }
    
    const rootDomain = rootNode.domain || 'Computer Science'
    
    // 根据层级过滤（只显示与根节点相关的边）
    let filteredEdges = propData.edges || []
    if (level === 'level1') {
      filteredEdges = filteredEdges.filter(e => e.level === 1 && (e.target === rootId || e.source === rootId))
    } else if (level === 'level2') {
      // Level2：显示引用Level1节点的边
      const level1Nodes = new Set()
      propData.edges.filter(e => e.level === 1 && (e.target === rootId || e.source === rootId)).forEach(e => {
        level1Nodes.add(e.source === rootId ? e.target : e.source)
      })
      filteredEdges = filteredEdges.filter(e => 
        e.level === 2 && (level1Nodes.has(e.target) || level1Nodes.has(e.source))
      )
    } else {
      // 全部层级：显示所有与根节点相关的边
      filteredEdges = filteredEdges.filter(e => 
        e.target === rootId || e.source === rootId ||
        propData.edges.some(e2 => 
          (e2.target === rootId || e2.source === rootId) && 
          (e2.source === e.target || e2.target === e.source || e2.source === e.source || e2.target === e.target)
        )
      )
    }
    
    // 获取相关节点（包括根节点）
    const relatedNodeIds = new Set([rootId])
    filteredEdges.forEach(edge => {
      relatedNodeIds.add(edge.source)
      relatedNodeIds.add(edge.target)
    })
    
    // 确保根节点在节点列表中
    let nodes = propData.nodes.filter(n => relatedNodeIds.has(n.paper_id))
    if (!nodes.find(n => n.paper_id === rootId)) {
      nodes.unshift(rootNode)
    }
    
    // 映射节点数据
    const mappedNodes = nodes.map((node, index) => {
      const isRoot = node.paper_id === rootId
      const domain = node.domain || 'Computer Science'
      const color = domainColors[domain] || domainColors['Other']
      
      return {
        id: node.paper_id,
        name: node.title?.substring(0, 30) + (node.title?.length > 30 ? '...' : '') || node.paper_id,
        value: node.n_citation || 0,
        category: isRoot ? 'root' : (domain === rootDomain ? 'same-domain' : 'other-domain'),
        symbolSize: isRoot ? 20 : Math.max(5, Math.min(15, Math.sqrt(node.n_citation || 1) / 5)),
        itemStyle: {
          color: color,
          borderColor: isRoot ? '#FFD700' : (domain === rootDomain ? '#fff' : 'transparent'),
          borderWidth: isRoot ? 3 : (domain === rootDomain ? 2 : 0)
        },
        label: {
          show: isRoot || index < 10, // 只显示根节点和前10个节点
          fontSize: isRoot ? 12 : 10
        }
      }
    })
    
    const edges = filteredEdges.map(edge => {
      const sourceNode = propData.nodes.find(n => n.paper_id === edge.source)
      const targetNode = propData.nodes.find(n => n.paper_id === edge.target)
      const isCrossDomain = edge.is_cross_domain || false
      const strength = edge.propagation_strength || 1
      
      return {
        source: edge.source,
        target: edge.target,
        value: strength,
        lineStyle: {
          width: Math.max(1, Math.min(4, Math.sqrt(strength) / 10)),
          color: isCrossDomain ? '#FF9800' : (sourceNode?.domain === rootDomain ? domainColors[rootDomain] : '#9E9E9E'),
          opacity: 0.7,
          curveness: 0.3
        },
        label: {
          show: false
        }
      }
    })
    
    const categories = [
      { name: 'root' },
      { name: 'same-domain' },
      { name: 'other-domain' }
    ]
    
    const option = {
      title: {
        text: '引用传播 3D 辐射树图',
        left: 'center',
        top: 10,
        textStyle: {
          fontSize: isActive ? 18 : 14,
          color: '#87CEEB'
        }
      },
      tooltip: {
        trigger: 'item',
        formatter: (params) => {
          if (params.dataType === 'node') {
            const node = propData.nodes.find(n => n.paper_id === params.data.id)
            if (node) {
              return `${node.title || params.data.name}<br/>引用量: ${node.n_citation || 0}<br/>领域: ${node.domain || 'Unknown'}<br/>年份: ${node.year || 'Unknown'}`
            }
          }
          return params.name
        }
      },
      legend: {
        show: false
      },
      grid: {
        left: isActive ? '10%' : '8%',
        right: isActive ? '10%' : '8%',
        top: isActive ? '15%' : '20%',
        bottom: isActive ? '10%' : '15%'
      },
      series: [{
        type: 'graph',
        layout: 'force',
        data: mappedNodes,
        links: edges,
        categories: categories,
        roam: true,
        label: {
          show: true,
          position: 'right',
          fontSize: isActive ? 11 : 9
        },
        labelLayout: {
          hideOverlap: true
        },
        lineStyle: {
          color: 'source',
          curveness: 0.3
        },
        emphasis: {
          focus: 'adjacency',
          lineStyle: {
            width: 4
          }
        },
        force: {
          repulsion: isActive ? 200 : 100,
          edgeLength: isActive ? 100 : 50,
          layoutAnimation: true
        }
      }]
    }
    
    chartInstance.current.setOption(option)
    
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

  const handleRootChange = async (newRootId) => {
    setRootPaperId(newRootId)
    try {
      const propData = await getCitationPropagationEnhanced()
      if (propData && propData.nodes && propData.nodes.length > 0) {
        // 重新构建以新根节点为中心的网络
        renderChart(propData, newRootId, levelFilter)
      }
    } catch (error) {
      console.error('切换根节点失败:', error)
    }
  }

  return (
    <div className="chart-container">
      {availableRoots.length > 0 && (
        <div className="chart-controls" style={{ marginBottom: '10px' }}>
          <span style={{ marginRight: '10px', color: '#87CEEB' }}>根节点:</span>
          <select
            value={rootPaperId || ''}
            onChange={(e) => handleRootChange(e.target.value)}
            style={{
              padding: '5px 10px',
              backgroundColor: 'transparent',
              color: '#87CEEB',
              border: '1px solid #87CEEB',
              borderRadius: '4px',
              cursor: 'pointer',
              maxWidth: isActive ? '400px' : '250px',
              fontSize: isActive ? '12px' : '10px'
            }}
          >
            {availableRoots.map(root => (
              <option key={root.paper_id} value={root.paper_id}>
                {root.title?.substring(0, 50) || root.paper_id} ({root.n_citation} 引用)
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="chart-controls" style={{ marginBottom: '10px' }}>
        <span style={{ marginRight: '10px', color: '#87CEEB' }}>层级筛选:</span>
        <button
          onClick={() => setLevelFilter('all')}
          style={{
            marginRight: '10px',
            padding: '5px 10px',
            backgroundColor: levelFilter === 'all' ? '#1E88E5' : 'transparent',
            color: '#87CEEB',
            border: '1px solid #87CEEB',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          全部
        </button>
        <button
          onClick={() => setLevelFilter('level1')}
          style={{
            marginRight: '10px',
            padding: '5px 10px',
            backgroundColor: levelFilter === 'level1' ? '#1E88E5' : 'transparent',
            color: '#87CEEB',
            border: '1px solid #87CEEB',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          Level1
        </button>
        <button
          onClick={() => setLevelFilter('level2')}
          style={{
            padding: '5px 10px',
            backgroundColor: levelFilter === 'level2' ? '#1E88E5' : 'transparent',
            color: '#87CEEB',
            border: '1px solid #87CEEB',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          Level2
        </button>
      </div>
      <div ref={chartRef} style={{ width: '100%', height: isActive ? '600px' : '280px' }}></div>
    </div>
  )
}

export default CitationPropagationTree

