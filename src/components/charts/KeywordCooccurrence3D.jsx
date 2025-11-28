import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getKeywordCooccurrence, getKeywordTrending, getStage6KeywordDomainMap, getKeywordDomainClassification } from '../../services/dataService'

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

const KeywordCooccurrence3D = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [minWeight, setMinWeight] = useState(50)
  const [minFreq, setMinFreq] = useState(1000)

  useEffect(() => {
    if (!chartRef.current) return

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current)
    }

    const loadData = async () => {
      const cooccurrenceData = await getKeywordCooccurrence()
      const trendingData = await getKeywordTrending()
      const domainMap = await getStage6KeywordDomainMap()
      const manualClassification = await getKeywordDomainClassification()
      
      if (!cooccurrenceData || !trendingData) {
        console.warn('数据加载失败')
        return
      }

      // 提取关键词频次
      const keywordFreq = {}
      if (trendingData.top) {
        trendingData.top.forEach(k => {
          const maxCount = Math.max(...(k.series || []).map(s => s.count_est || 0))
          keywordFreq[k.keyword] = maxCount
        })
      }

      // 过滤关键词（频次>=minFreq）
      const keywords = Object.keys(keywordFreq).filter(k => keywordFreq[k] >= minFreq)
      
      // 构建节点数据
      const nodes = keywords.map(keyword => {
        // 优先使用手动分类，其次使用Stage6的映射，最后归为Other
        const keywordLower = keyword.toLowerCase()
        const keywordOriginal = keyword
        // 尝试多种匹配方式
        const domain = manualClassification[keywordLower] || 
                       manualClassification[keywordOriginal] || 
                       domainMap[keyword] || 
                       domainMap[keywordLower] || 
                       'Other'
        const freq = keywordFreq[keyword]
        
        return {
          name: keyword,
          value: freq,
          category: domain,
          symbolSize: Math.max(8, Math.min(30, Math.sqrt(freq) / 10)),
          itemStyle: {
            color: domainColors[domain] || '#6C757D'
          }
        }
      })
      
      // 统计分类结果
      const domainStats = {}
      nodes.forEach(node => {
        domainStats[node.category] = (domainStats[node.category] || 0) + 1
      })
      console.log('关键词分类统计:', domainStats)

      // 构建边数据（共现权重>=minWeight）
      const edges = cooccurrenceData
        .filter(edge => {
          return keywords.includes(edge.source) && 
                 keywords.includes(edge.target) && 
                 (edge.weight_est || edge.weight || 0) >= minWeight
        })
        .map(edge => {
          const sourceLower = edge.source.toLowerCase()
          const targetLower = edge.target.toLowerCase()
          const sourceDomain = manualClassification[sourceLower] || 
                               manualClassification[edge.source] || 
                               domainMap[edge.source] || 
                               domainMap[sourceLower] || 
                               'Other'
          const targetDomain = manualClassification[targetLower] || 
                               manualClassification[edge.target] || 
                               domainMap[edge.target] || 
                               domainMap[targetLower] || 
                               'Other'
          const isCrossDomain = sourceDomain !== targetDomain
          
          return {
            source: edge.source,
            target: edge.target,
            value: edge.weight_est || edge.weight || 0,
            lineStyle: {
              width: Math.max(1, Math.min(5, Math.sqrt(edge.weight_est || edge.weight || 0) / 10)),
              color: isCrossDomain ? 'rgba(150,150,150,0.3)' : domainColors[sourceDomain] || '#6C757D',
              type: isCrossDomain ? 'dashed' : 'solid',
              curveness: 0.3
            }
          }
        })

      // 按领域分组（用于图例）- 只显示实际存在的领域
      const existingDomains = [...new Set(nodes.map(n => n.category))]
      const categories = existingDomains
        .sort((a, b) => {
          // 将Other放在最后
          if (a === 'Other') return 1
          if (b === 'Other') return -1
          return a.localeCompare(b)
        })
        .map(domain => ({
          name: domain,
          itemStyle: {
            color: domainColors[domain] || '#6C757D'
          }
        }))

      const option = {
        backgroundColor: 'transparent',
        title: {
          text: '关键词共现网络',
          left: 'center',
          top: isActive ? 15 : 10,
          textStyle: {
            fontSize: isActive ? 16 : 12,
            color: '#333'
          }
        },
        grid: {
          left: isActive ? '5%' : '3%',
          right: isActive ? '15%' : '3%',
          top: isActive ? '20%' : '25%',
          bottom: isActive ? '15%' : '20%',
          containLabel: false
        },
        tooltip: {
          trigger: 'item',
          formatter: (params) => {
            if (params.dataType === 'node') {
              return `${params.data.name}<br/>频次: ${params.data.value?.toLocaleString() || 0}<br/>领域: ${params.data.category || 'Other'}`
            } else {
              return `${params.data.source} ↔ ${params.data.target}<br/>共现权重: ${params.data.value?.toLocaleString() || 0}`
            }
          }
        },
        legend: {
          show: isActive,
          data: categories.map(c => c.name),
          orient: 'vertical',
          right: 10,
          top: 'middle',
          textStyle: {
            fontSize: 10
          }
        },
        series: [{
          type: 'graph',
          layout: 'force',
          animation: true,
          data: nodes,
          links: edges,
          categories: categories,
          roam: isActive,
          label: {
            show: isActive,
            position: 'right',
            fontSize: 10,
            formatter: '{b}'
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
              width: 8
            }
          },
          force: {
            repulsion: isActive ? 200 : 80,
            gravity: 0.15,
            edgeLength: isActive ? 100 : 60,
            layoutAnimation: true
          }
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
  }, [isActive, minWeight, minFreq])

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      {isActive && (
        <div style={{ 
          position: 'absolute', 
          top: 10, 
          left: 10, 
          zIndex: 10,
          display: 'flex',
          gap: '10px',
          flexDirection: 'column',
          backgroundColor: 'rgba(255,255,255,0.9)',
          padding: '10px',
          borderRadius: '4px'
        }}>
          <div style={{ fontSize: '12px', marginBottom: '5px' }}>最小共现权重:</div>
          <input
            type="range"
            min="10"
            max="200"
            value={minWeight}
            onChange={(e) => setMinWeight(parseInt(e.target.value))}
            style={{ width: '150px' }}
          />
          <span style={{ fontSize: '11px', color: '#666' }}>{minWeight}</span>
          
          <div style={{ fontSize: '12px', marginTop: '10px', marginBottom: '5px' }}>最小关键词频次:</div>
          <input
            type="range"
            min="500"
            max="5000"
            step="100"
            value={minFreq}
            onChange={(e) => setMinFreq(parseInt(e.target.value))}
            style={{ width: '150px' }}
          />
          <span style={{ fontSize: '11px', color: '#666' }}>{minFreq}</span>
        </div>
      )}

      <div ref={chartRef} style={{ width: '100%', height: '100%' }} />
    </div>
  )
}

export default KeywordCooccurrence3D

