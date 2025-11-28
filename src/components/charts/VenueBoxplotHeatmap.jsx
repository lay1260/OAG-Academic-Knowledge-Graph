import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getVenueBoxplot } from '../../services/dataService'
import './Chart.css'

const VenueBoxplotHeatmap = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [selectedYearRange, setSelectedYearRange] = useState([2010, 2024])

  useEffect(() => {
    if (!chartRef.current) return

    const loadData = async () => {
      try {
        const boxplotData = await getVenueBoxplot()
        
        if (!boxplotData || !boxplotData.data || boxplotData.data.length === 0) {
          console.warn('期刊箱线图数据为空')
          return
        }
        
        renderChart(boxplotData, selectedYearRange)
      } catch (error) {
        console.error('加载期刊箱线图数据失败:', error)
      }
    }
    
    loadData()
    
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [isActive, selectedYearRange])

  const renderChart = (boxplotData, yearRange) => {
    if (!chartRef.current) return
    
    if (chartInstance.current) {
      chartInstance.current.dispose()
    }
    
    chartInstance.current = echarts.init(chartRef.current)
    
    // 过滤年份范围
    const filteredData = boxplotData.data.filter(d => 
      d.year >= yearRange[0] && d.year <= yearRange[1]
    )
    
    // 构建热力图数据
    const heatmapData = []
    const boxplotSeriesData = []
    const years = [...new Set(filteredData.map(d => d.year))].sort()
    // 新数据格式：使用High/Mid-High/Mid-Low/Low替代Q1-Q4
    const tiers = boxplotData.tier_order || ['High', 'Mid-High', 'Mid-Low', 'Low']
    
    // 计算最大平均引用量（用于热力色映射）
    const maxAvgCitation = Math.max(...filteredData.map(d => d.avg_citation || 0))
    
    tiers.forEach((tier, tierIdx) => {
      years.forEach((year, yearIdx) => {
        // JSON字段名是tier，不是venue_tier
        const item = filteredData.find(d => d.tier === tier && d.year === year)
        if (item) {
          // JSON字段名是avg，不是avg_citation
          heatmapData.push([yearIdx, tierIdx, item.avg || 0])
          
          // 箱线图数据：[min, Q1, median, Q3, max]
          // JSON字段名是min, q1, median, q3, max（小写）
          boxplotSeriesData.push({
            name: `${year}-${tier}`,
            value: [
              item.min || 0,
              item.q1 || 0,
              item.median || 0,
              item.q3 || 0,
              item.max || 0
            ],
            avgCitation: item.avg || 0,
            outliers: item.outliers || []
          })
        }
      })
    })
    
    // 期刊层级颜色（新数据格式：High/Mid-High/Mid-Low/Low）
    const tierColors = {
      'High': '#E53935',
      'Mid-High': '#FB8C00',
      'Mid-Low': '#FDD835',
      'Low': '#81C784',
      // 兼容旧格式
      'Q1': '#E53935',
      'Q2': '#FB8C00',
      'Q3': '#FDD835',
      'Q4': '#81C784'
    }
    
    const option = {
      title: {
        text: '期刊引用分布动态热力箱线图（基于引用强度分层）',
        subtext: boxplotData.group_comparison && boxplotData.group_comparison[yearRange[1]] 
          ? `${yearRange[1]}年高/低影响力期刊引用比: ${boxplotData.group_comparison[yearRange[1]].high_low_ratio.toFixed(2)}`
          : '',
        left: 'center',
        top: 10,
        textStyle: {
          fontSize: isActive ? 18 : 14,
          color: '#87CEEB'
        },
        subtextStyle: {
          fontSize: isActive ? 12 : 10,
          color: '#87CEEB'
        }
      },
      tooltip: {
        trigger: 'item',
        formatter: (params) => {
          if (params.seriesType === 'heatmap') {
            return `年份: ${years[params.value[0]]}<br/>层级: ${tiers[params.value[1]]}<br/>平均引用: ${params.value[2].toFixed(1)}`
          } else if (params.seriesType === 'boxplot') {
            const data = params.data
            const [min, q1, median, q3, max] = data.value
            return `${params.name}<br/>最小值: ${min}<br/>Q1: ${q1}<br/>中位数: ${median}<br/>Q3: ${q3}<br/>最大值: ${max}<br/>平均引用: ${data.avgCitation.toFixed(1)}`
          }
          return params.name
        }
      },
      grid: {
        left: isActive ? '10%' : '8%',
        right: isActive ? '15%' : '10%',
        top: isActive ? '15%' : '20%',
        bottom: isActive ? '20%' : '25%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: years,
        axisLabel: {
          rotate: 45,
          interval: 1,
          fontSize: isActive ? 11 : 9
        },
        name: '年份',
        nameLocation: 'middle',
        nameGap: 30
      },
      yAxis: {
        type: 'category',
        data: tiers,
        axisLabel: {
          fontSize: isActive ? 12 : 10
        },
        name: '期刊影响力层级',
        nameLocation: 'middle',
        nameGap: 50
      },
      visualMap: {
        type: 'continuous',
        min: 0,
        max: maxAvgCitation,
        inRange: {
          color: ['#FFF3E0', '#FFE0B2', '#FFCC80', '#FFB74D', '#FF9800']
        },
        orient: 'vertical',
        right: '5%',
        top: 'center',
        calculable: true,
        text: ['高', '低'],
        textStyle: {
          color: '#87CEEB'
        }
      },
      series: [
        // 热力底色
        {
          name: '平均引用量',
          type: 'heatmap',
          data: heatmapData,
          label: {
            show: false
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowOffsetY: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            }
          }
        },
        // 箱线图叠加
        {
          name: '引用分布',
          type: 'boxplot',
          data: boxplotSeriesData,
          itemStyle: {
            color: (params) => {
              const tier = tiers[Math.floor(params.dataIndex / years.length)]
              return tierColors[tier] || '#9E9E9E'
            },
            borderColor: '#333',
            borderWidth: 1
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowOffsetY: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            }
          }
        }
      ],
      dataZoom: [
        {
          type: 'slider',
          orient: 'horizontal',
          bottom: '5%',
          start: 0,
          end: 100,
          filterMode: 'filter'
        }
      ]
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
        <span style={{ marginRight: '10px', color: '#87CEEB' }}>年份范围:</span>
        <input
          type="range"
          min="2010"
          max="2024"
          value={selectedYearRange[0]}
          onChange={(e) => setSelectedYearRange([parseInt(e.target.value), selectedYearRange[1]])}
          style={{ marginRight: '10px' }}
        />
        <span style={{ color: '#87CEEB', marginRight: '10px' }}>{selectedYearRange[0]}</span>
        <input
          type="range"
          min="2010"
          max="2024"
          value={selectedYearRange[1]}
          onChange={(e) => setSelectedYearRange([selectedYearRange[0], parseInt(e.target.value)])}
        />
        <span style={{ color: '#87CEEB' }}>{selectedYearRange[1]}</span>
      </div>
      <div ref={chartRef} style={{ width: '100%', height: isActive ? '600px' : '280px' }}></div>
    </div>
  )
}

export default VenueBoxplotHeatmap

