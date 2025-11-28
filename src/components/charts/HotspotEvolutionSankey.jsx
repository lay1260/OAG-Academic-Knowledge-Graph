import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getStage5Domains, getStage5CSSubtopics } from '../../services/dataService'

// 学科领域颜色映射
const domainColors = {
  'Computer Science': '#2E86AB',
  'Mathematics': '#A23B72',
  'Physics': '#F18F01',
  'Chemistry': '#C73E1D',
  'Biology': '#6A994E',
  'Medicine': '#BC4749',
  'Public Health': '#06A77D',
  'Neuroscience': '#7209B7',
  'Pharmacology': '#F77F00',
  'Psychology': '#FCBF49',
  'Economics': '#D62828',
  'Business & Management': '#F77F00',
  'Social Sciences': '#E63946',
  'Environmental Science': '#2A9D8F',
  'Earth & Planetary': '#264653',
  'Astronomy': '#E76F51',
  'Materials Science': '#219EBC',
  'Energy': '#FFB703',
  'Electrical Engineering': '#023047',
  'Mechanical Engineering': '#8ECAE6',
  'Civil Engineering': '#126782',
  'Art & Humanities': '#9B5DE5',
  'Other': '#6C757D'
}

// CS子主题颜色（基于CS主色衍生）
const csSubtopicColors = {
  'Computer Vision': '#1565C0',
  'Natural Language Processing': '#1976D2',
  'Machine Learning': '#1E88E5',
  'Data Mining': '#2196F3',
  'Information Retrieval': '#42A5F5',
  'Databases': '#64B5F6',
  'Computer Networks': '#90CAF9',
  'Security & Privacy': '#BBDEFB',
  'Software Engineering': '#C5E1F5',
  'Theoretical CS': '#D1E7F0',
  'Robotics': '#E1F5FE',
  'Human-Computer Interaction': '#E3F2FD',
  'Computer Graphics': '#E8F4F8',
  'Other': '#E3F2FD'
}

const HotspotEvolutionSankey = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [yearRange, setYearRange] = useState([2010, 2020])
  const [viewMode, setViewMode] = useState('domain') // 'domain' 或 'subtopic'

  useEffect(() => {
    if (!chartRef.current) return

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current)
    }

    const loadData = async () => {
      const domainsData = await getStage5Domains()
      const csSubtopicsData = await getStage5CSSubtopics()
      
      if (!domainsData || !csSubtopicsData) {
        console.warn('数据加载失败')
        return
      }

      const [yearStart, yearEnd] = yearRange
      const domainList = (domainsData.list || []).filter(d => d !== 'Other')
      const csSubtopicList = (csSubtopicsData.list || []).filter(s => s !== 'Other')

      // 构建节点和边
      const nodes = []
      const links = []

      if (viewMode === 'domain') {
        // 领域间流转（同层级）
        // 确保年份是字符串格式
        const startShares = domainsData.yearly?.[String(yearStart)]?.shares || domainsData.yearly?.[yearStart]?.shares || {}
        const endShares = domainsData.yearly?.[String(yearEnd)]?.shares || domainsData.yearly?.[yearEnd]?.shares || {}
        const endTotal = domainsData.yearly?.[String(yearEnd)]?.total || domainsData.yearly?.[yearEnd]?.total || 0
        
        console.log('桑基图数据:', { yearStart, yearEnd, startShares, endShares, endTotal })

        // 添加领域节点
        domainList.forEach((domain, idx) => {
          nodes.push({
            name: domain,
            itemStyle: { color: domainColors[domain] || '#6C757D' }
          })
        })

        // 计算流转 - 改进算法：计算领域份额的实际变化
        domainList.forEach(source => {
          const sourceStartShare = startShares[source] || 0
          const sourceEndShare = endShares[source] || 0
          
          // 如果该领域份额增加，说明有流入；如果减少，说明有流出
          domainList.forEach(target => {
            if (source !== target) {
              const targetStartShare = startShares[target] || 0
              const targetEndShare = endShares[target] || 0
              
              // 计算流转：如果source减少且target增加，则从source流向target
              const sourceFlow = (sourceStartShare - sourceEndShare) * endTotal
              const targetFlow = (targetEndShare - targetStartShare) * endTotal
              
              // 如果两个领域都有变化，且方向相反，计算流转值
              if (sourceFlow > 0 && targetFlow > 0) {
                // 取较小的值作为流转量（保守估计）
                const flowValue = Math.min(sourceFlow, targetFlow) * 0.3 // 假设30%的份额变化是相互流转
                
                if (flowValue > 100) {
                  links.push({
                    source: source,
                    target: target,
                    value: flowValue,
                    lineStyle: {
                      color: 'gradient',
                      curveness: 0.3
                    }
                  })
                }
              }
            }
          })
        })
        
        // 如果links为空，至少显示节点
        if (links.length === 0 && nodes.length > 0) {
          console.warn('桑基图：未找到有效的流转关系，仅显示节点')
        }
      } else {
        // 领域→CS子主题流转（跨层级）
        const csCounts = csSubtopicsData.yearly?.[String(yearEnd)]?.counts || csSubtopicsData.yearly?.[yearEnd]?.counts || {}

        // 添加领域节点（仅Computer Science）
        nodes.push({
          name: 'Computer Science',
          itemStyle: { color: domainColors['Computer Science'] }
        })

        // 添加CS子主题节点
        csSubtopicList.forEach(subtopic => {
          nodes.push({
            name: subtopic,
            itemStyle: { color: csSubtopicColors[subtopic] || '#E3F2FD' }
          })

          const count = csCounts[subtopic] || 0
          if (count > 0) {
            links.push({
              source: 'Computer Science',
              target: subtopic,
              value: count,
              lineStyle: {
                color: 'gradient',
                curveness: 0.5
              }
            })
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
              return `${params.name}<br/>${params.value || ''}`
            } else {
              return `${params.data.source} → ${params.data.target}<br/>流量: ${params.data.value?.toLocaleString() || 0}`
            }
          }
        },
        grid: {
          left: isActive ? '5%' : '3%',
          right: isActive ? '5%' : '3%',
          top: isActive ? '15%' : '20%',
          bottom: isActive ? '15%' : '25%',
          containLabel: true
        },
        series: [{
          type: 'sankey',
          layout: 'none',
          emphasis: {
            focus: 'adjacency'
          },
          data: nodes,
          links: links.length > 0 ? links : [],
          lineStyle: {
            color: 'gradient',
            curveness: 0.5
          },
          label: {
            show: isActive,
            fontSize: isActive ? 12 : 10,
            color: '#333'
          },
          itemStyle: {
            borderWidth: 1,
            borderColor: '#fff'
          },
          // 如果只有节点没有边，至少显示节点
          nodeGap: 8,
          nodeWidth: 20,
          nodeAlign: 'justify'
        }]
      }

      chartInstance.current.setOption(option, true)
    }

    loadData()

    const handleResize = () => {
      if (chartInstance.current) {
        chartInstance.current.resize()
      }
    }

    window.addEventListener('resize', handleResize)
    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [isActive, yearRange, viewMode])

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div style={{ 
        position: 'absolute', 
        top: 10, 
        right: 10, 
        zIndex: 10,
        display: 'flex',
        gap: '10px'
      }}>
        <button
          onClick={() => setViewMode('domain')}
          style={{
            padding: '5px 10px',
            fontSize: '12px',
            backgroundColor: viewMode === 'domain' ? '#2E86AB' : '#f0f0f0',
            color: viewMode === 'domain' ? '#fff' : '#333',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          领域流转
        </button>
        <button
          onClick={() => setViewMode('subtopic')}
          style={{
            padding: '5px 10px',
            fontSize: '12px',
            backgroundColor: viewMode === 'subtopic' ? '#2E86AB' : '#f0f0f0',
            color: viewMode === 'subtopic' ? '#fff' : '#333',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          CS子主题
        </button>
      </div>
      
      <div style={{ 
        position: 'absolute', 
        bottom: 10, 
        left: '50%', 
        transform: 'translateX(-50%)',
        zIndex: 10,
        display: 'flex',
        gap: '10px',
        alignItems: 'center'
      }}>
        <input
          type="range"
          min="2000"
          max="2024"
          value={yearRange[0]}
          onChange={(e) => setYearRange([parseInt(e.target.value), yearRange[1]])}
          style={{ width: '150px' }}
        />
        <span style={{ fontSize: '12px', color: '#666' }}>{yearRange[0]}</span>
        <span style={{ fontSize: '12px', color: '#666' }}>→</span>
        <input
          type="range"
          min="2000"
          max="2024"
          value={yearRange[1]}
          onChange={(e) => setYearRange([yearRange[0], parseInt(e.target.value)])}
          style={{ width: '150px' }}
        />
        <span style={{ fontSize: '12px', color: '#666' }}>{yearRange[1]}</span>
      </div>

      <div ref={chartRef} style={{ width: '100%', height: '100%' }} />
    </div>
  )
}

export default HotspotEvolutionSankey

