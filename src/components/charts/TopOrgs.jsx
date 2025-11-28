import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getTopOrgs, getOrgsGeocoded, getStage6OrgDomains } from '../../services/dataService'
import OrgGlobeLeaflet from './OrgGlobeLeaflet'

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
  Other: '#6C757D'
}

const orgNameTranslations = {
  '清华大学': 'Tsinghua University',
  '北京大学': 'Peking University',
  '浙江大学': 'Zhejiang University',
  '上海交通大学': 'Shanghai Jiao Tong University',
  '复旦大学': 'Fudan University',
  '南京大学': 'Nanjing University',
  '中国科学院': 'Chinese Academy of Sciences',
  '中国科学院大学': 'University of Chinese Academy of Sciences',
  '哈尔滨工业大学': 'Harbin Institute of Technology',
  '中山大学': 'Sun Yat-sen University',
  '中国科学技术大学': 'University of Science and Technology of China',
  '北京航空航天大学': 'Beihang University',
  '华中科技大学': 'Huazhong University of Science and Technology',
  '武汉大学': 'Wuhan University',
  '天津大学': 'Tianjin University',
  '西安交通大学': 'Xi\'an Jiaotong University',
  '东南大学': 'Southeast University',
  '北京理工大学': 'Beijing Institute of Technology',
  '同济大学': 'Tongji University',
  '华南理工大学': 'South China University of Technology'
}

const chineseCharRegex = /[\u4e00-\u9fa5]/

const getContinentColor = (country = '') => {
  const asia = ['China', 'Japan', 'South Korea', 'India', 'Singapore', 'Taiwan']
  const na = ['United States', 'Canada']
  const eu = ['Germany', 'United Kingdom', 'France', 'Italy', 'Spain', 'Netherlands']
  if (asia.some(c => country.includes(c))) return '#E63946'
  if (na.some(c => country.includes(c))) return '#2E86AB'
  if (eu.some(c => country.includes(c))) return '#06A77D'
  return '#F18F01'
}

const medalColors = ['#FFD700', '#C0C0C0', '#CD7F32']

const metricConfig = {
  paper_count_est: {
    label: '论文数',
    axisName: '论文数量（万篇）'
  },
  citation_sum_est: {
    label: '引用数',
    axisName: '引用数量（万次）'
  }
}

const parseCoord = (value) => {
  if (value === undefined || value === null || value === '') return undefined
  const num = Number(value)
  return Number.isNaN(num) ? undefined : num
}

const translateOrgName = (name = '') => {
  if (!name) return 'Unknown Institution'
  if (orgNameTranslations[name]) return orgNameTranslations[name]
  if (chineseCharRegex.test(name)) {
    return orgNameTranslations[name] || name
  }
  return name
}

const TopOrgs = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const topDataRef = useRef([])
  const lastHighlightRef = useRef(null)

  const [sortBy, setSortBy] = useState('paper_count_est')
  const [globeData, setGlobeData] = useState([])
  const [highlightedOrgId, setHighlightedOrgId] = useState(null)
  const [mapViewMode, setMapViewMode] = useState('paper')

  useEffect(() => {
    if (!chartRef.current) return
    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current)
    }

    const loadData = async () => {
      const orgs = await getTopOrgs()
      const geocoded = await getOrgsGeocoded()
      const orgDomains = await getStage6OrgDomains()
      
      console.log('TopOrgs: 数据加载', {
        orgsCount: orgs?.length || 0,
        geocodedCount: geocoded?.length || 0,
        orgDomainsCount: Object.keys(orgDomains || {}).length,
        firstOrg: orgs?.[0]
      })

      const geoMap = new Map()
      geocoded.forEach(org => {
        if (org.org_id) geoMap.set(org.org_id, org)
        if (org.org_name) geoMap.set(org.org_name, org)
      })

      // 增加显示的机构数量到50个
      const enrichedOrgs = orgs.slice(0, 50).map(org => {
        // 使用org_id_or_name作为主键匹配
        const orgId = org.org_id_or_name
        const geo = geoMap.get(orgId) || {}
        const domainData = orgDomains?.[orgId] || {}
        const topDomain = domainData.top_domain || 'Other'
        const idKey = orgId
        const rawName = org.org_name || orgId || '未知机构'
        const displayName = translateOrgName(rawName)

        return {
          ...org,
          ...geo,
          idKey,
          displayName,
          rawName,
          // 确保使用正确的字段名：paper_count_est 和 citation_sum_est
          paper_count_est: org.paper_count_est || 0,
          citation_sum_est: org.citation_sum_est || 0,
          // 修复南纬问题：University of Sydney和墨尔本大学的纬度应该是负数
          latitude: (() => {
            const lat = parseCoord(geo.latitude ?? geo.lat ?? geo.lat_deg)
            const orgName = (org.org_name || orgId || '').toLowerCase()
            // 检查是否是澳大利亚的大学（南纬）
            if (orgName.includes('sydney') || orgName.includes('melbourne') || orgName.includes('墨尔本')) {
              // 如果纬度是正数且大于30，应该是南纬（负数）
              if (lat > 0 && lat > 30) {
                return -lat
              }
            }
            return lat
          })(),
          longitude: parseCoord(geo.longitude ?? geo.lng ?? geo.lon ?? geo.long),
          topDomain,
          topDomainRatio: domainData.top_domain_ratio || 0,
          topDomainColor: domainColors[topDomain] || domainColors.Other,
          continentColor: getContinentColor(geo.country || '')
        }
      })

      setGlobeData(enrichedOrgs)

      const sortedOrgs = [...enrichedOrgs].sort((a, b) => {
        const aVal = a[sortBy] || 0
        const bVal = b[sortBy] || 0
        return bVal - aVal
      })

      const top10 = sortedOrgs.slice(0, 10)
      topDataRef.current = top10

      const orgNames = top10.map((org, idx) => {
        const base = org.displayName || org.rawName || 'Unknown'
        const decorated = idx < 3 ? `${['🥇', '🥈', '🥉'][idx]} ${base}` : base
        return decorated
      })

      const values = top10.map(org => org[sortBy] || 0)
      const metric = metricConfig[sortBy]

      const option = {
        backgroundColor: 'transparent',
        title: {
          text: `Top10机构排行榜（按${metric.label}排序）`,
          left: 'center',
          top: isActive ? 10 : 0, // 小图模式下隐藏标题
          show: isActive, // 小图模式下不显示标题
          textStyle: {
            color: 'rgba(30, 144, 255, 0.9)',
            fontSize: isActive ? 16 : 12
          }
        },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          formatter: (params) => {
            const idx = params[0].dataIndex
            const org = top10[idx]
            return `${org.displayName || org.rawName}<br/>
            论文数: ${((org.paper_count_est || 0) / 10000).toFixed(1)}万篇<br/>
            引用数: ${((org.citation_sum_est || 0) / 10000).toFixed(1)}万次<br/>
            ${org.country ? `国家: ${org.country}` : ''}`
          }
        },
        grid: {
          left: isActive ? '25%' : '32%', // 增加left边距，给y轴标签更多空间
          right: isActive ? '8%' : '8%',
          bottom: isActive ? '10%' : '15%', // 小图模式下让图表居中
          top: isActive ? '16%' : '10%', // 小图模式下减少顶部空间（因为标题已隐藏）
          containLabel: false
        },
        xAxis: {
          type: 'value',
          name: metric.axisName,
          nameTextStyle: {
            color: 'rgba(70, 130, 180, 0.8)',
            fontSize: isActive ? 12 : 10
          },
          axisLine: {
            lineStyle: { color: 'rgba(135, 206, 250, 0.5)' }
          },
          axisLabel: {
            color: 'rgba(70, 130, 180, 0.8)',
            fontSize: isActive ? 11 : 9,
            formatter: (value) => (value / 10000).toFixed(0)
          },
          splitLine: {
            lineStyle: {
              color: 'rgba(135, 206, 250, 0.1)',
              type: 'dashed'
            }
          }
        },
        yAxis: {
          type: 'category',
          data: orgNames,
          axisLine: {
            lineStyle: { color: 'rgba(135, 206, 250, 0.5)' }
          },
          axisLabel: {
            color: 'rgba(70, 130, 180, 0.8)',
            fontSize: isActive ? 11 : 8, // 小图时减小字体
            interval: 0, // 始终显示所有标签
            rotate: 0, // 不旋转，保持水平
            width: isActive ? 100 : 70, // 增加标签宽度，确保文字完整显示
            overflow: 'none', // 不截断，允许完整显示
            formatter: (value) => {
              // 如果标签太长，可以适当缩短
              if (value.length > 15) {
                return value.substring(0, 15) + '...'
              }
              return value
            }
          }
        },
        series: [{
          name: metric.label,
          type: 'bar',
          data: top10.map((org, idx) => ({
            value: values[idx],
            itemStyle: {
              color: idx < 3 ? medalColors[idx] : org.continentColor || '#6C757D'
            }
          })),
          label: {
            show: true,
            position: 'right',
            formatter: (params) => `${(params.value / 10000).toFixed(1)}万`,
            color: 'rgba(70, 130, 180, 0.8)',
            fontSize: isActive ? 11 : 9
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 12,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            }
          }
        }],
        animation: true,
        animationDuration: 1000
      }

      chartInstance.current.setOption(option)
      chartInstance.current.off('mouseover')
      chartInstance.current.off('mouseout')
      chartInstance.current.off('click')

      chartInstance.current.on('mouseover', (params) => {
        const org = top10[params.dataIndex]
        if (org) {
          setHighlightedOrgId(org.idKey)
        }
      })

      chartInstance.current.on('mouseout', () => {
        setHighlightedOrgId(null)
      })

      chartInstance.current.on('click', (params) => {
        const org = top10[params.dataIndex]
        if (org) {
          setHighlightedOrgId(org.idKey)
        }
      })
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
  }, [isActive, sortBy])

  useEffect(() => {
    if (!chartInstance.current || !topDataRef.current.length) return
    if (lastHighlightRef.current !== null) {
      chartInstance.current.dispatchAction({
        type: 'downplay',
        seriesIndex: 0,
        dataIndex: lastHighlightRef.current
      })
      lastHighlightRef.current = null
    }
    if (highlightedOrgId) {
      const idx = topDataRef.current.findIndex(org => org.idKey === highlightedOrgId)
      if (idx >= 0) {
        chartInstance.current.dispatchAction({
          type: 'highlight',
          seriesIndex: 0,
          dataIndex: idx
        })
        lastHighlightRef.current = idx
      }
    }
  }, [highlightedOrgId])

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div
        style={{
          display: isActive ? 'grid' : 'block',
          gridTemplateColumns: isActive ? '1.25fr 1fr' : undefined,
          gap: isActive ? '18px' : 0,
          height: '100%',
          alignItems: 'stretch'
        }}
      >
        <div style={{ width: '100%', minHeight: isActive ? 360 : 220, position: 'relative' }}>
          {/* 条形图的视图切换按钮 - 放在条形图的右上角（地图的左边） */}
          {isActive && (
            <div
              style={{
                position: 'absolute',
                top: 10,
                right: 10,
                zIndex: 10,
                display: 'flex',
                gap: '8px',
                flexDirection: 'column'
              }}
            >
              <button
                onClick={() => setSortBy('paper_count_est')}
                style={{
                  padding: '6px 12px',
                  border: 'none',
                  borderRadius: '4px',
                  background: sortBy === 'paper_count_est' ? '#2E86AB' : 'rgba(46, 134, 171, 0.3)',
                  color: 'white',
                  cursor: 'pointer',
                  fontSize: '11px'
                }}
              >
                论文数
              </button>
              <button
                onClick={() => setSortBy('citation_sum_est')}
                style={{
                  padding: '6px 12px',
                  border: 'none',
                  borderRadius: '4px',
                  background: sortBy === 'citation_sum_est' ? '#2E86AB' : 'rgba(46, 134, 171, 0.3)',
                  color: 'white',
                  cursor: 'pointer',
                  fontSize: '11px'
                }}
              >
                引用数
              </button>
            </div>
          )}
          <div
            ref={chartRef}
            style={{
              width: '100%',
              height: '100%',
              transition: 'height 0.5s cubic-bezier(0.4, 0, 0.2, 1)'
            }}
          />
        </div>

        {isActive && (
          <div
            style={{
              minHeight: 360,
              height: '100%',
              borderRadius: '12px',
              border: '1px solid rgba(80, 140, 200, 0.25)',
              background: 'rgba(6, 18, 35, 0.85)',
              overflow: 'hidden',
              position: 'relative',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <OrgGlobeLeaflet
              data={globeData}
              highlightedOrgId={highlightedOrgId}
              onOrgSelect={(id) => setHighlightedOrgId(id)}
              isActive={isActive}
              viewMode={sortBy === 'paper_count_est' ? 'paper' : 'citation'}
            />
          </div>
        )}
      </div>
    </div>
  )
}

export default TopOrgs

