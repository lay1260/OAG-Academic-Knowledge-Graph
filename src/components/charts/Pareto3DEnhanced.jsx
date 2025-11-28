import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getStage11ParetoData } from '../../services/dataService'
import './Chart.css'

const TOPIC_COLORS = {
  'Computer Science': '#8E24AA',
  'Mathematics': '#3949AB',
  'Physics': '#00897B',
  'Chemistry': '#F9A825',
  'Biology': '#43A047',
  'Medicine': '#E53935',
  'Other': '#90A4AE'
}

const VIEW_PRESETS = {
  orbit: { 
    startAngle: 0, 
    clockwise: false,
    topicRadius: ['8%', '22%'],
    timeRadius: ['25%', '40%'],
    coreRadius: ['45%', '72%'],
    timeOffset: 20,
    coreOffset: -10
  },
  top: { 
    startAngle: 90, 
    clockwise: true,
    topicRadius: ['10%', '24%'],
    timeRadius: ['28%', '42%'],
    coreRadius: ['48%', '75%'],
    timeOffset: 15,
    coreOffset: -5
  },
  side: { 
    startAngle: -45, 
    clockwise: false,
    topicRadius: ['6%', '20%'],
    timeRadius: ['23%', '38%'],
    coreRadius: ['42%', '70%'],
    timeOffset: 25,
    coreOffset: -15
  }
}

const Pareto3DEnhanced = ({ isActive }) => {
  const ringChartRef = useRef(null)
  const lineChartRef = useRef(null)
  const ringChartInstance = useRef(null)
  const lineChartInstance = useRef(null)
  const [paretoData, setParetoData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selectedTopic, setSelectedTopic] = useState('ALL')
  const [selectedPeriod, setSelectedPeriod] = useState('ALL')
  const [viewMode, setViewMode] = useState('orbit')

  useEffect(() => {
    if (!ringChartRef.current || !lineChartRef.current) return
    let mounted = true

    const loadData = async () => {
      setLoading(true)
      const data = await getStage11ParetoData()
      if (!mounted) return
      setParetoData(data)
      renderRingChart(data, selectedTopic, selectedPeriod, viewMode)
      renderLineChart(data)
      setLoading(false)
    }

    loadData()

    return () => {
      mounted = false
      if (ringChartInstance.current) {
        if (ringChartInstance.current.__resizeHandler) {
          window.removeEventListener('resize', ringChartInstance.current.__resizeHandler)
        }
        ringChartInstance.current.dispose()
        ringChartInstance.current = null
      }
      if (lineChartInstance.current) {
        if (lineChartInstance.current.__resizeHandler) {
          window.removeEventListener('resize', lineChartInstance.current.__resizeHandler)
        }
        lineChartInstance.current.dispose()
        lineChartInstance.current = null
      }
    }
  }, [isActive])

  useEffect(() => {
    if (paretoData) {
      renderRingChart(paretoData, selectedTopic, selectedPeriod, viewMode)
      renderLineChart(paretoData)
    }
  }, [paretoData, selectedTopic, selectedPeriod, viewMode, isActive])

  const renderRingChart = (data, topicFilter, periodFilter, currentViewMode) => {
    const container = ringChartRef.current
    if (!container || !data) return
    if (container.clientWidth === 0 || container.clientHeight === 0) {
      requestAnimationFrame(() => renderChart(data, topicFilter, periodFilter, currentViewMode))
      return
    }

    if (ringChartInstance.current) {
      ringChartInstance.current.dispose()
    }
    ringChartInstance.current = echarts.init(container)

    const coreLayer = data.core_layer || []
    const timeLayer = data.time_layer || []
    const topicLayer = data.topic_layer || []
    const criticalGroup = data.pareto_critical_group_id

    const topicSeriesData = topicLayer.map((item) => ({
      value: item.paper_count,
      name: item.topic,
      itemStyle: {
        color: TOPIC_COLORS[item.topic] || TOPIC_COLORS.Other,
        opacity: topicFilter === 'ALL' || topicFilter === item.topic ? 1 : 0.3,
        shadowBlur: 15,
        shadowColor: 'rgba(255,255,255,0.3)'
      },
      label: { show: item.value > 0 }
    }))

    const timeSeriesData = timeLayer.map((item) => ({
      value: item.paper_count,
      name: item.period,
      itemStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 1, 1, [
          { offset: 0, color: '#64B5F6' },
          { offset: 1, color: '#0D47A1' }
        ]),
        opacity: periodFilter === 'ALL' || periodFilter === item.period ? 0.95 : 0.3,
        shadowBlur: 12,
        shadowColor: 'rgba(33,150,243,0.35)'
      }
    }))

    const coreSeriesData = coreLayer.map((item) => ({
      value: item.paper_count,
      name: `G${item.group_id + 1}`,
      itemStyle: {
        color: item.group_id === criticalGroup ? '#FF7043' : '#CFD8DC',
        opacity: item.group_id <= criticalGroup ? 0.95 : 0.5,
        shadowBlur: item.group_id === criticalGroup ? 15 : 5,
        shadowColor: item.group_id === criticalGroup ? 'rgba(255,112,67,0.5)' : 'rgba(84,110,122,0.2)'
      },
      tooltip: {
        valueFormatter: () => `${item.citation_cum_pct.toFixed(2)}%`
      }
    }))

    const viewPreset = VIEW_PRESETS[currentViewMode] || VIEW_PRESETS.orbit
    const { startAngle, clockwise, topicRadius, timeRadius, coreRadius, timeOffset, coreOffset } = viewPreset

    const option = {
      title: {
        text: '3D多层帕累托光环',
        left: 'center',
        top: 10,
        textStyle: { color: '#87CEEB', fontSize: isActive ? 18 : 14 }
      },
      tooltip: {
        trigger: 'item',
        formatter: (params) => {
          if (params.seriesName === '主题层') {
            const topic = topicLayer.find((t) => t.topic === params.name)
            return `${params.name}<br/>论文占比: ${topic?.paper_pct.toFixed(1)}%<br/>引用占比: ${topic?.citation_pct.toFixed(1)}%`
          }
          if (params.seriesName === '时间层') {
            const period = timeLayer.find((t) => t.period === params.name)
            return `${params.name}<br/>论文占比: ${period?.paper_pct.toFixed(1)}%<br/>引用占比: ${period?.citation_pct.toFixed(1)}%`
          }
          if (params.seriesName === '核心层') {
            const core = coreLayer[params.dataIndex]
            return `${params.name}<br/>累计论文: ${core.paper_cum_pct.toFixed(2)}%<br/>累计引用: ${core.citation_cum_pct.toFixed(2)}%`
          }
          return params.name
        }
      },
      legend: {
        bottom: 10,
        textStyle: { color: '#B0BEC5' },
        data: ['主题层', '时间层', '核心层']
      },
      series: [
        {
          name: '主题层',
          type: 'pie',
          radius: topicRadius,
          startAngle,
          clockwise,
          avoidLabelOverlap: false,
          zlevel: 3,
          label: {
            show: false
          },
          labelLine: { show: false },
          data: topicSeriesData
        },
        {
          name: '时间层',
          type: 'pie',
          radius: timeRadius,
          startAngle: startAngle + timeOffset,
          clockwise: !clockwise,
          zlevel: 2,
          label: { show: false },
          labelLine: { show: false },
          data: timeSeriesData
        },
        {
          name: '核心层',
          type: 'pie',
          radius: coreRadius,
          startAngle: startAngle + coreOffset,
          clockwise,
          minAngle: 0.5,
          zlevel: 1,
          label: { show: false },
          labelLine: { show: false },
          data: coreSeriesData
        }
      ],
      graphic: [
        {
          type: 'ring',
          shape: { cx: '50%', cy: '55%', r: 330, r0: 300 },
          style: {
            fill: 'rgba(255,255,255,0.02)',
            stroke: 'rgba(135,206,235,0.25)'
          }
        }
      ]
    }

    ringChartInstance.current.setOption(option)

    const handleResize = () => {
      if (ringChartInstance.current) ringChartInstance.current.resize()
    }
    window.addEventListener('resize', handleResize)
    ringChartInstance.current.__resizeHandler = handleResize
  }

  const renderLineChart = (data) => {
    if (!lineChartRef.current || !data) return
    if (lineChartRef.current.clientWidth === 0 || lineChartRef.current.clientHeight === 0) {
      requestAnimationFrame(() => renderLineChart(data))
      return
    }
    if (lineChartInstance.current) {
      lineChartInstance.current.dispose()
    }
    lineChartInstance.current = echarts.init(lineChartRef.current)
    const coreLayer = data.core_layer || []
    const xAxis = coreLayer.map((g) => `G${g.group_id + 1}`)
    const paperCum = coreLayer.map((g) => g.paper_cum_pct)
    const citationCum = coreLayer.map((g) => g.citation_cum_pct)
    const criticalGroup = data.pareto_critical_group_id

    // 计算80%作者贡献线（如果有数据）
    const top20AuthorPct = data.top20_author_pct || 0

    const option = {
      title: {
        text: '累计占比趋势分析',
        left: 'center',
        top: 10,
        textStyle: { color: '#87CEEB', fontSize: isActive ? 16 : 12 }
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'cross',
          label: { backgroundColor: '#6a7985' }
        },
        formatter: (params) => {
          let result = `${params[0].axisValue}<br/>`
          params.forEach((param) => {
            result += `${param.seriesName}: ${param.value?.toFixed ? param.value.toFixed(2) : param.value}%<br/>`
          })
          if (criticalGroup != null) {
            const groupIndex = parseInt(params[0].axisValue.replace('G', '')) - 1
            if (groupIndex === criticalGroup) {
              result += '<span style="color: #FF7043;">★ 帕累托临界组</span>'
            }
          }
          return result
        }
      },
      legend: {
        data: ['论文累计占比', '引用累计占比'],
        textStyle: { color: '#B0BEC5' },
        top: 35
      },
      grid: {
        left: '10%',
        right: '8%',
        top: '20%',
        bottom: '15%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: xAxis,
        axisLine: { lineStyle: { color: '#78909C' } },
        axisLabel: { color: '#CFD8DC', fontSize: 11 },
        name: '作者组',
        nameTextStyle: { color: '#B0BEC5', fontSize: 12 }
      },
      yAxis: {
        type: 'value',
        max: 100,
        name: '累计占比(%)',
        nameTextStyle: { color: '#B0BEC5', fontSize: 12 },
        axisLabel: { color: '#CFD8DC', formatter: '{value}%' },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } }
      },
      series: [
        {
          name: '论文累计占比',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: { color: '#64B5F6', width: 2.5 },
          itemStyle: { color: '#64B5F6' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(100, 181, 246, 0.3)' },
              { offset: 1, color: 'rgba(100, 181, 246, 0.05)' }
            ])
          },
          emphasis: {
            focus: 'series',
            itemStyle: { borderWidth: 2, borderColor: '#90CAF9' }
          },
          data: paperCum
        },
        {
          name: '引用累计占比',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: { color: '#FFB74D', width: 2.5 },
          itemStyle: { color: '#FFB74D' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(255, 183, 77, 0.25)' },
              { offset: 1, color: 'rgba(255, 183, 77, 0.05)' }
            ])
          },
          emphasis: {
            focus: 'series',
            itemStyle: { borderWidth: 2, borderColor: '#FFCC80' }
          },
          markLine: {
            data: [
              { 
                yAxis: 80, 
                name: '80% 引用线',
                label: { 
                  color: '#FF7043', 
                  formatter: '80% 引用线',
                  position: 'end'
                },
                lineStyle: { 
                  type: 'dashed', 
                  color: '#FF7043',
                  width: 2
                }
              },
              ...(top20AuthorPct > 0 ? [{
                yAxis: top20AuthorPct,
                name: '前20%作者贡献',
                label: {
                  color: '#FFA726',
                  formatter: `${top20AuthorPct.toFixed(1)}% 作者贡献`,
                  position: 'end'
                },
                lineStyle: {
                  type: 'dashed',
                  color: '#FFA726',
                  width: 2
                }
              }] : [])
            ]
          },
          markPoint: {
            data: [
              { type: 'max', name: '最大值', itemStyle: { color: '#FF9800' } },
              ...(criticalGroup != null ? [{
                coord: [criticalGroup, citationCum[criticalGroup] || 0],
                name: '临界组',
                itemStyle: { color: '#FF7043' },
                symbol: 'diamond',
                symbolSize: 12
              }] : [])
            ]
          },
          data: citationCum
        }
      ],
      graphic: criticalGroup != null ? [
        {
          type: 'text',
          left: 'center',
          top: '85%',
          style: {
            text: `帕累托临界组: G${criticalGroup + 1} (${citationCum[criticalGroup]?.toFixed(1) || 0}%)`,
            fill: '#FF7043',
            fontSize: 12,
            fontWeight: 'bold'
          }
        }
      ] : []
    }

    lineChartInstance.current.setOption(option)
    const handleResize = () => {
      if (lineChartInstance.current) lineChartInstance.current.resize()
    }
    window.addEventListener('resize', handleResize)
    lineChartInstance.current.__resizeHandler = handleResize
  }

  const handleExport = () => {
    if (!paretoData) return
    const payload = JSON.stringify(paretoData, null, 2)
    const blob = new Blob([payload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'pareto_stage11.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  const chartControls = () => {
    if (!paretoData) return null
    const topicOptions = ['ALL', ...paretoData.topic_layer.map((t) => t.topic)]
    const periodOptions = ['ALL', ...paretoData.time_layer.map((t) => t.period)]

    return (
      <div className="chart-controls" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span style={{ color: '#87CEEB', fontSize: 12 }}>主题筛选:</span>
          <select
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: 4, background: 'rgba(255,255,255,0.05)', color: '#ECEFF1' }}
          >
            {topicOptions.map((topic) => (
              <option key={topic} value={topic}>{topic === 'ALL' ? '全部主题' : topic}</option>
            ))}
          </select>
          <span style={{ color: '#87CEEB', fontSize: 12 }}>时间段:</span>
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: 4, background: 'rgba(255,255,255,0.05)', color: '#ECEFF1' }}
          >
            {periodOptions.map((period) => (
              <option key={period} value={period}>{period === 'ALL' ? '全部时间' : period}</option>
            ))}
          </select>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button
            onClick={handleExport}
            style={{
              padding: '6px 12px',
              borderRadius: 4,
              border: '1px solid rgba(135,206,250,0.4)',
              background: 'rgba(255,255,255,0.05)',
              color: '#E3F2FD',
              cursor: 'pointer'
            }}
          >
            导出JSON
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="chart-container">
      {loading && <div className="chart-loading">加载帕累托数据...</div>}
      {chartControls()}
      <div className="pareto-dual" style={{ position: 'relative' }}>
        <div
          ref={ringChartRef}
          className="pareto-visual"
          style={{ height: isActive ? '500px' : '360px' }}
        />
        <div
          ref={lineChartRef}
          className="pareto-visual"
          style={{ height: isActive ? '500px' : '360px' }}
        />
        {paretoData && (
          <div style={{ 
            position: 'absolute', 
            left: 20, 
            bottom: 20, 
            display: 'flex', 
            flexDirection: 'column', 
            gap: 12,
            zIndex: 10
          }}>
            <div style={{ 
              background: 'rgba(3, 7, 18, 0.85)', 
              border: '1px solid rgba(100, 181, 246, 0.5)', 
              borderRadius: 8,
              padding: '10px 14px',
              minWidth: 140
            }}>
              <span style={{ color: '#B0BEC5', fontSize: 12, display: 'block' }}>前20%作者贡献</span>
              <strong style={{ color: '#64B5F6', fontSize: 18, marginTop: 4, display: 'block', opacity: 1, fontWeight: 'bold' }}>
                {paretoData.top20_author_pct?.toFixed(1)}%
              </strong>
            </div>
            <div style={{ 
              background: 'rgba(3, 7, 18, 0.85)', 
              border: '1px solid rgba(255, 152, 0, 0.5)', 
              borderRadius: 8,
              padding: '10px 14px',
              minWidth: 140
            }}>
              <span style={{ color: '#B0BEC5', fontSize: 12, display: 'block' }}>帕累托临界组</span>
              <strong style={{ color: '#FF9800', fontSize: 18, marginTop: 4, display: 'block', opacity: 1, fontWeight: 'bold' }}>
                {paretoData.pareto_critical_group_id != null ? `第 ${paretoData.pareto_critical_group_id + 1} 组` : '—'}
              </strong>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Pareto3DEnhanced
