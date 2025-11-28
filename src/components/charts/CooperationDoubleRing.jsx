import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getCooperationNetworkDoubleRing } from '../../services/dataService'
import './Chart.css'

const CooperationDoubleRing = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [filterType, setFilterType] = useState('all') // 'all', 'core-core', 'mentor-student'

  useEffect(() => {
    if (!chartRef.current) return

    const loadData = async () => {
      try {
        const networkData = await getCooperationNetworkDoubleRing()
        
        if (!networkData || !networkData.nodes || networkData.nodes.length === 0) {
          console.warn('合作网络数据为空')
          return
        }
        
        renderChart(networkData, filterType)
      } catch (error) {
        console.error('加载合作网络数据失败:', error)
      }
    }
    
    loadData()
    
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [isActive, filterType])

  const renderChart = (networkData, filter) => {
    if (!chartRef.current) return
    
    if (chartInstance.current) {
      chartInstance.current.dispose()
    }
    
    chartInstance.current = echarts.init(chartRef.current)
    
    // 过滤边
    let filteredEdges = networkData.edges || []
    if (filter === 'core-core') {
      filteredEdges = filteredEdges.filter(e => e.is_core_to_core)
    } else if (filter === 'mentor-student') {
      filteredEdges = filteredEdges.filter(e => e.is_mentor_student)
    }
    
    // 获取相关节点
    const relatedNodeIds = new Set()
    filteredEdges.forEach(edge => {
      relatedNodeIds.add(edge.source)
      relatedNodeIds.add(edge.target)
    })
    
    const nodes = networkData.nodes
      .filter(n => relatedNodeIds.has(n.author_id))
      .map(node => ({
        id: node.author_id,
        name: node.name || node.author_id,
        value: node.h_index || node.paper_count_est || 0,
        category: node.is_core ? 'core' : 'edge',
        symbolSize: node.is_core 
          ? Math.max(8, Math.min(15, (node.h_index || 0) / 2))
          : Math.max(3, Math.min(8, (node.paper_count_est || 0) / 5)),
        itemStyle: {
          color: node.sub_topic_color || '#1E88E5',
          borderColor: node.is_core ? '#fff' : 'transparent',
          borderWidth: node.is_core ? 2 : 0
        },
        label: {
          show: node.is_core || false,
          fontSize: isActive ? 11 : 9
        }
      }))
    
    const edges = filteredEdges.map(edge => ({
      source: edge.source,
      target: edge.target,
      value: edge.coop_count || 1,
      lineStyle: {
        width: Math.max(1, Math.min(4, edge.coop_count || 1)),
        color: edge.is_mentor_student 
          ? '#D32F2F' 
          : (edge.coop_years >= 3 ? '#FF9800' : '#E0E0E0'),
        opacity: 0.6,
        type: edge.is_core_to_core ? 'solid' : 'dashed'
      }
    }))
    
    const categories = [
      { name: 'core' },
      { name: 'edge' }
    ]
    
    const option = {
      title: {
        text: '核心-边缘双环合作网络圈图',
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
            const node = networkData.nodes.find(n => n.author_id === params.data.id)
            if (node) {
              return `${node.name || params.data.name}<br/>h-index: ${node.h_index || 0}<br/>论文数: ${node.paper_count_est || 0}<br/>类型: ${node.is_core ? '核心' : '边缘'}`
            }
          }
          return params.name
        }
      },
      legend: {
        data: ['核心作者', '边缘作者'],
        top: 40,
        textStyle: {
          fontSize: isActive ? 11 : 9,
          color: '#87CEEB'
        }
      },
      series: [{
        type: 'graph',
        layout: 'force',
        data: nodes,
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

  return (
    <div className="chart-container">
      <div className="chart-controls" style={{ marginBottom: '10px' }}>
        <span style={{ marginRight: '10px', color: '#87CEEB' }}>关系筛选:</span>
        <button
          onClick={() => setFilterType('all')}
          style={{
            marginRight: '10px',
            padding: '5px 10px',
            backgroundColor: filterType === 'all' ? '#1E88E5' : 'transparent',
            color: '#87CEEB',
            border: '1px solid #87CEEB',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          全部
        </button>
        <button
          onClick={() => setFilterType('core-core')}
          style={{
            marginRight: '10px',
            padding: '5px 10px',
            backgroundColor: filterType === 'core-core' ? '#1E88E5' : 'transparent',
            color: '#87CEEB',
            border: '1px solid #87CEEB',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          核心-核心
        </button>
        <button
          onClick={() => setFilterType('mentor-student')}
          style={{
            padding: '5px 10px',
            backgroundColor: filterType === 'mentor-student' ? '#1E88E5' : 'transparent',
            color: '#87CEEB',
            border: '1px solid #87CEEB',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          导师-学生
        </button>
      </div>
      <div ref={chartRef} style={{ width: '100%', height: isActive ? '600px' : '280px' }}></div>
    </div>
  )
}

export default CooperationDoubleRing

