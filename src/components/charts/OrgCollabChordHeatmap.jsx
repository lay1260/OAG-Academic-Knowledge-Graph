import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getOrgCollabChordHeatmap } from '../../services/dataService'
import './Chart.css'

const OrgCollabChordHeatmap = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [dimension, setDimension] = useState('org') // 'org' or 'country'

  useEffect(() => {
    if (!chartRef.current) return

    const loadData = async () => {
      try {
        const chordData = await getOrgCollabChordHeatmap()
        
        if (!chordData || !chordData.data || chordData.data.length === 0) {
          console.warn('跨机构合作和弦图数据为空')
          return
        }
        
        renderChart(chordData, dimension)
      } catch (error) {
        console.error('加载跨机构合作和弦图数据失败:', error)
      }
    }
    
    loadData()
    
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [isActive, dimension])

  const renderChart = (chordData, dim) => {
    if (!chartRef.current) return
    
    if (chartInstance.current) {
      chartInstance.current.dispose()
    }
    
    chartInstance.current = echarts.init(chartRef.current)
    
    // 过滤维度
    const filteredData = dim === 'org'
      ? chordData.data.filter(d => d.dimension === 'org')
      : chordData.data.filter(d => d.dimension === 'country')
    
    // 构建和弦图数据
    const mainNodes = filteredData.map(d => d.name)
    const typeNodes = ['跨机构', '跨国', '跨主题']
    const allNodes = [...mainNodes, ...typeNodes]
    
    // 构建矩阵
    const matrix = mainNodes.map(mainNode => {
      const nodeData = filteredData.find(d => d.name === mainNode)
      return typeNodes.map(type => {
        return nodeData?.coop_data?.[type] || 0
      })
    })
    
    // 计算统计
    const totalCrossOrg = filteredData.reduce((sum, d) => sum + (d.coop_data?.['跨机构'] || 0), 0)
    const totalCrossCountry = filteredData.reduce((sum, d) => sum + (d.coop_data?.['跨国'] || 0), 0)
    const totalCrossTopic = filteredData.reduce((sum, d) => sum + (d.coop_data?.['跨主题'] || 0), 0)
    const total = totalCrossOrg + totalCrossCountry + totalCrossTopic
    
    const option = {
      title: {
        text: '跨机构合作模式和弦热力图',
        subtext: `跨机构: ${((totalCrossOrg / total) * 100).toFixed(1)}% | 跨国: ${((totalCrossCountry / total) * 100).toFixed(1)}% | 跨主题: ${((totalCrossTopic / total) * 100).toFixed(1)}%`,
        left: 'center',
        top: 10,
        textStyle: {
          fontSize: isActive ? 18 : 14,
          color: '#87CEEB'
        },
        subtextStyle: {
          fontSize: isActive ? 14 : 12,
          color: '#87CEEB'
        }
      },
      tooltip: {
        trigger: 'item',
        formatter: (params) => {
          return `${params.name}<br/>合作次数: ${params.value || 0}`
        }
      },
      series: [{
        type: 'chord',
        data: allNodes.map((name, index) => {
          if (index < mainNodes.length) {
            const nodeData = filteredData.find(d => d.name === name)
            return {
              name: name,
              value: (nodeData?.coop_data?.['跨机构'] || 0) + (nodeData?.coop_data?.['跨国'] || 0) + (nodeData?.coop_data?.['跨主题'] || 0),
              itemStyle: {
                color: nodeData?.domain_color || nodeData?.continent_color || '#1E88E5'
              }
            }
          } else {
            const type = typeNodes[index - mainNodes.length]
            const typeColors = {
              '跨机构': '#E53935',
              '跨国': '#FB8C00',
              '跨主题': '#81C784'
            }
            return {
              name: type,
              value: type === '跨机构' ? totalCrossOrg : (type === '跨国' ? totalCrossCountry : totalCrossTopic),
              itemStyle: {
                color: typeColors[type]
              }
            }
          }
        }),
        matrix: matrix,
        ribbonType: true,
        label: {
          show: true,
          fontSize: isActive ? 11 : 9
        },
        emphasis: {
          focus: 'adjacency'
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
        <span style={{ marginRight: '10px', color: '#87CEEB' }}>主体维度:</span>
        <button
          onClick={() => setDimension('org')}
          style={{
            marginRight: '10px',
            padding: '5px 10px',
            backgroundColor: dimension === 'org' ? '#1E88E5' : 'transparent',
            color: '#87CEEB',
            border: '1px solid #87CEEB',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          机构
        </button>
        <button
          onClick={() => setDimension('country')}
          style={{
            padding: '5px 10px',
            backgroundColor: dimension === 'country' ? '#1E88E5' : 'transparent',
            color: '#87CEEB',
            border: '1px solid #87CEEB',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          国家
        </button>
      </div>
      <div ref={chartRef} style={{ width: '100%', height: isActive ? '600px' : '280px' }}></div>
    </div>
  )
}

export default OrgCollabChordHeatmap

