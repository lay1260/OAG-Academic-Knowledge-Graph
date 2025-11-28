import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getCitationTimeseries, getYearOverview } from '../../services/dataService'
import './Chart.css'

const CitationBurstWaterfall = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [selectedDomains, setSelectedDomains] = useState([])
  const [topPapers, setTopPapers] = useState([])

  useEffect(() => {
    if (!chartRef.current) return

    const loadData = async () => {
      try {
        const timeseriesData = await getCitationTimeseries()
        
        console.log('Citation timeseries data loaded:', {
          type: typeof timeseriesData,
          isObject: timeseriesData !== null && typeof timeseriesData === 'object',
          keysCount: timeseriesData && typeof timeseriesData === 'object' ? Object.keys(timeseriesData).length : 0
        })
        
        if (!timeseriesData || typeof timeseriesData !== 'object' || Object.keys(timeseriesData).length === 0) {
          console.warn('引用爆发数据为空或格式错误')
          return
        }
        
        // 直接从citation_timeseries中获取Top20论文（按total_citations排序）
        const allPapers = Object.entries(timeseriesData)
          .map(([paperId, data]) => ({
            paperId,
            ...data
          }))
          .filter(p => {
            const hasYearly = p.yearly_citations && typeof p.yearly_citations === 'object' && Object.keys(p.yearly_citations).length > 0
            if (!hasYearly) {
              console.warn(`论文 ${p.paperId} 缺少yearly_citations数据`)
            }
            return hasYearly
          })
          .sort((a, b) => (b.total_citations || 0) - (a.total_citations || 0))
          .slice(0, 20)
        
        console.log(`找到 ${allPapers.length} 篇有效论文`)
        
        if (allPapers.length === 0) {
          console.warn('没有找到有效的论文数据')
          return
        }
        
        // 构建图表数据
        const papers = []
        const domains = new Set()
        
        for (const paper of allPapers) {
          const paperId = paper.paperId
          const yearData = paper
          
          // JSON字段名是yearly_citations，不是yearly
          if (!yearData || !yearData.yearly_citations) {
            console.warn(`论文 ${paperId} 缺少yearly_citations`)
            continue
          }
          
          const domain = yearData.domain || 'Computer Science'
          domains.add(domain)
          
          // 新数据格式：yearly_citations的键是字符串
          const years = Object.keys(yearData.yearly_citations).map(Number).sort((a, b) => a - b)
          const citations = years.map(y => {
            // 尝试字符串键和数字键
            return yearData.yearly_citations[String(y)] || yearData.yearly_citations[y] || 0
          })
          
          // 使用JSON中的burst_years，如果没有则计算
          let burstNodes = yearData.burst_years || []
          if (burstNodes.length === 0) {
            // 如果没有burst_years，则计算
            for (let i = 1; i < citations.length; i++) {
              const prev = citations[i - 1] || 0.1
              const curr = citations[i] || 0
              const growthRate = (curr - prev) / prev
              const totalCitations = citations.reduce((a, b) => a + b, 0)
              const yearPct = curr / totalCitations
              
              if (growthRate > 1 || yearPct >= 0.2) {
                burstNodes.push({
                  year: years[i],
                  citations: curr,
                  growthRate,
                  strength: growthRate * curr
                })
              }
            }
          } else {
            // 转换burst_years格式（如果是从JSON来的）
            burstNodes = burstNodes.map(b => ({
              year: b.year || b.year_published,
              citations: b.citations || b.citation_count || 0,
              growthRate: b.growth_rate || 0,
              strength: b.strength || b.citations || 0
            }))
          }
          
          papers.push({
            paperId,
            title: yearData.title || '',
            domain,
            year: yearData.year_published || years[0],
            years,
            citations,
            totalCitations: yearData.total_citations || citations.reduce((a, b) => a + b, 0),
            burstNodes,
            halfLifeYear: yearData.half_life_year || null
          })
        }
        
        console.log(`构建了 ${papers.length} 篇论文的图表数据`)
        
        setTopPapers(papers)
        setSelectedDomains(Array.from(domains))
        
        // 渲染图表
        if (papers.length > 0) {
          renderChart(papers, Array.from(domains))
        } else {
          console.warn('没有论文数据可渲染')
        }
      } catch (error) {
        console.error('加载引用爆发数据失败:', error)
        console.error('错误堆栈:', error.stack)
      }
    }
    
    loadData()
    
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [isActive])

  const renderChart = (papers, allDomains) => {
    if (!chartRef.current) {
      console.warn('图表容器不存在')
      return
    }
    
    if (!papers || papers.length === 0) {
      console.warn('没有论文数据可渲染')
      return
    }
    
    console.log('开始渲染图表，论文数量:', papers.length)
    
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
    
    // 过滤选中的领域
    const filteredPapers = selectedDomains.length > 0 
      ? papers.filter(p => selectedDomains.includes(p.domain))
      : papers
    
    if (filteredPapers.length === 0) {
      console.warn('过滤后没有论文数据')
      return
    }
    
    // 收集所有年份（用于X轴）
    const allYears = new Set()
    filteredPapers.forEach(paper => {
      paper.years.forEach(year => allYears.add(year))
    })
    const sortedYears = Array.from(allYears).sort((a, b) => a - b)
    
    console.log('年份范围:', sortedYears[0], '到', sortedYears[sortedYears.length - 1])
    
    // 构建系列数据（每篇论文一个系列）
    const series = []
    
    filteredPapers.forEach((paper, index) => {
      const color = domainColors[paper.domain] || domainColors['Other']
      
      // 构建数据点：为每个年份创建数据点
      const dataPoints = sortedYears.map(year => {
        const yearIndex = paper.years.indexOf(year)
        const citations = yearIndex >= 0 ? (paper.citations[yearIndex] || 0) : 0
        return {
          value: citations,
          year,
          citations
        }
      })
      
      // 主系列：柱状图（按年份对齐）
      series.push({
        name: paper.title.substring(0, 30) + (paper.title.length > 30 ? '...' : ''),
        type: 'bar',
        data: dataPoints.map(d => d.value),
        itemStyle: {
          color: color,
          opacity: 0.8
        },
        emphasis: {
          itemStyle: {
            opacity: 1
          }
        },
        label: {
          show: false
        },
        tooltip: {
          formatter: (params) => {
            const year = sortedYears[params.dataIndex]
            const citations = dataPoints[params.dataIndex].value
            return `${paper.title}<br/>年份: ${year}<br/>引用量: ${citations}`
          }
        }
      })
      
      // 爆发节点标记（使用markPoint）
      if (paper.burstNodes && paper.burstNodes.length > 0) {
        const markPoints = paper.burstNodes.map(burst => {
          const yearIndex = sortedYears.indexOf(burst.year)
          if (yearIndex >= 0) {
            const citations = paper.citations[paper.years.indexOf(burst.year)] || 0
            return {
              name: '爆发',
              coord: [yearIndex, citations],
              value: citations,
              symbolSize: Math.min(20, Math.max(8, Math.sqrt(burst.strength || burst.citations || 1) * 2)),
              itemStyle: {
                color: '#FFD700',
                borderColor: color,
                borderWidth: 2
              },
              label: {
                show: true,
                formatter: `爆发\n${(burst.growthRate || 0).toFixed(1)}x`,
                fontSize: 9,
                color: '#fff',
                backgroundColor: 'rgba(0,0,0,0.5)',
                padding: [2, 4]
              }
            }
          }
          return null
        }).filter(Boolean)
        
        if (markPoints.length > 0) {
          // 将markPoint添加到对应的系列
          const seriesIndex = series.length - 1
          if (series[seriesIndex]) {
            series[seriesIndex].markPoint = {
              data: markPoints
            }
          }
        }
      }
    })
    
    console.log('构建了', series.length, '个系列，年份范围:', sortedYears[0], '-', sortedYears[sortedYears.length - 1])
    
    const option = {
      title: {
        text: '关键论文引用爆发 3D 层叠瀑布图',
        left: 'center',
        top: 10,
        textStyle: {
          fontSize: isActive ? 18 : 14,
          color: '#87CEEB'
        }
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'shadow'
        },
        formatter: (params) => {
          if (params.length === 0) return ''
          const param = params[0]
          const data = param.data
          if (typeof data === 'object' && data.year) {
            return `${param.seriesName}<br/>年份: ${data.year}<br/>引用量: ${data.citations}`
          }
          return `${param.seriesName}<br/>值: ${param.value}`
        }
      },
      legend: {
        show: false, // 论文太多，不显示图例
        type: 'scroll',
        orient: 'vertical',
        right: 10,
        top: 60,
        textStyle: {
          fontSize: 10
        }
      },
      grid: {
        left: isActive ? '10%' : '8%',
        right: isActive ? '15%' : '10%',
        top: isActive ? '15%' : '20%',
        bottom: isActive ? '15%' : '25%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: sortedYears.map(y => String(y)),
        axisLabel: {
          rotate: 45,
          interval: Math.max(0, Math.floor(sortedYears.length / 15)),
          fontSize: isActive ? 11 : 9
        },
        name: '年份',
        nameLocation: 'middle',
        nameGap: 30
      },
      yAxis: {
        type: 'value',
        name: '引用量',
        nameLocation: 'middle',
        nameGap: 50,
        axisLabel: {
          fontSize: isActive ? 11 : 9
        }
      },
      series: series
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

  const handleDomainToggle = (domain) => {
    setSelectedDomains(prev => {
      if (prev.includes(domain)) {
        return prev.filter(d => d !== domain)
      } else {
        return [...prev, domain]
      }
    })
  }

  return (
    <div className="chart-container">
      <div className="chart-controls" style={{ marginBottom: '10px' }}>
        <span style={{ marginRight: '10px', color: '#87CEEB' }}>领域筛选:</span>
        {Array.from(new Set(topPapers.map(p => p.domain))).map(domain => (
          <label key={domain} style={{ marginRight: '15px', color: '#87CEEB', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={selectedDomains.includes(domain) || selectedDomains.length === 0}
              onChange={() => handleDomainToggle(domain)}
              style={{ marginRight: '5px' }}
            />
            {domain}
          </label>
        ))}
      </div>
      <div ref={chartRef} style={{ width: '100%', height: isActive ? '600px' : '280px' }}></div>
    </div>
  )
}

export default CitationBurstWaterfall

