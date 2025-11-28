/**
 * 数据服务 - 从JSON文件加载统计数据
 */

// 数据缓存
let dataCache = {};

/**
 * 加载JSON文件
 */
async function loadJSONFile(filePath) {
  if (dataCache[filePath]) {
    return dataCache[filePath];
  }
  
  try {
    // 使用相对路径，JSON文件需要放在public目录或通过代理访问
    const response = await fetch(filePath);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    dataCache[filePath] = data;
    return data;
  } catch (error) {
    console.error(`加载数据文件失败: ${filePath}`, error);
    return null;
  }
}

// 数据文件基础路径（需要配置符号链接或复制文件到public目录）
const DATA_BASE_PATH = '/oag/oag'
const STAGE11_FILE = `${DATA_BASE_PATH}/precomputed_stage11_spatiotemporal.json`

/**
 * 获取年度统计数据
 */
export async function getYearlySummary() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_recent.json`);
  return data?.yearly_summary || {};
}

/**
 * 获取学科分类汇总
 */
export async function getCategorySummary() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage3.json`);
  return data?.category_summary || {};
}

/**
 * 获取Top机构列表
 */
export async function getTopOrgs() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_recent.json`);
  return data?.org_top || [];
}

/**
 * 获取关键词趋势
 */
export async function getKeywordTrending() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage3.json`);
  return data?.keyword_trending || {};
}

/**
 * 获取年度关键词统计
 */
export async function getKeywordTopYear() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_recent.json`);
  return data?.keyword_top_year || {};
}

/**
 * 获取主题年度分布
 */
export async function getTopicYearlyDistribution() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage4.json`);
  return data?.topic_modeling?.topic_yearly_distribution || {};
}

/**
 * 获取期刊类型年度分布
 */
export async function getVenueTypeYear() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_recent.json`);
  return data?.venue_type_year || {};
}

/**
 * 获取历史年度概览数据（2000-2024）
 */
export async function getYearOverview() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_summary_1_expanded.json`);
  return data?.year_overview || {};
}

/**
 * 获取历史年度venue分布数据（2000-2024）
 */
export async function getYearVenueDistribution() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_summary_1_expanded.json`);
  return data?.year_venue_distribution || {};
}

/**
 * 获取Stage5学科领域数据
 */
export async function getStage5Domains() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage5_topics.json`);
  return data?.domains || {};
}

/**
 * 获取Stage5 CS子主题数据
 */
export async function getStage5CSSubtopics() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage5_topics.json`);
  return data?.cs_subtopics || {};
}

/**
 * 获取引用年龄数据
 */
export async function getCitationAge() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage3.json`);
  return data?.citation_age || {};
}

/**
 * 获取突增检测数据
 */
export async function getBurstDetection() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage4.json`);
  return data?.burst_detection || {};
}

/**
 * 获取机构地理编码数据
 */
export async function getOrgsGeocoded() {
  // 文件在 oag/system/public/oag/oag/orgs_geocoded.json
  const data = await loadJSONFile('/oag/oag/orgs_geocoded.json');
  if (data && Array.isArray(data)) {
    return data;
  }
  console.warn('无法加载orgs_geocoded.json，返回空数组');
  return [];
}

/**
 * 获取Stage6领域引用数据
 */
export async function getStage6DomainCitations() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage6_citations.json`);
  return data?.domain_citations || {};
}

/**
 * 获取Stage6机构领域分布数据
 */
export async function getStage6OrgDomains() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage6_citations.json`);
  return data?.org_domains || {};
}

/**
 * 获取Stage6关键词领域映射
 */
export async function getStage6KeywordDomainMap() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage6_citations.json`);
  return data?.keyword_domain_map || {};
}

/**
 * 获取Stage7领域引用数据（按窗口类型）
 * @param {string} windowType - 'instant', '5year', '10year'
 */
export async function getStage7DomainCitations(windowType = 'instant') {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage7_citations.json`);
  return data?.domain_citations_by_window?.[windowType] || {};
}

/**
 * 获取Stage8样本计数数据（用于计算置信区间）
 */
export async function getStage8SampleCounts() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage8_sample_counts.json`);
  return data || {};
}

/**
 * 获取关键词共现数据
 */
export async function getKeywordCooccurrence() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage3.json`);
  return data?.keyword_cooccurrence || [];
}

/**
 * 获取关键词领域分类映射（手动标注）
 * 支持加载主文件和多个批次文件
 */
export async function getKeywordDomainClassification() {
  const map = {};
  let totalLoaded = 0;
  
  // 加载主分类文件
  const mainData = await loadJSONFile(`${DATA_BASE_PATH}/keyword_domain_classification.json`);
  if (mainData && mainData.keywords) {
    mainData.keywords.forEach(item => {
      if (item.keyword && item.domain && item.domain.trim() !== '') {
        map[item.keyword.toLowerCase()] = item.domain;
        map[item.keyword] = item.domain;
        totalLoaded++;
      }
    });
  }
  
  // 加载批次文件（batch2到batch10）
  for (let i = 2; i <= 10; i++) {
    try {
      const batchData = await loadJSONFile(`${DATA_BASE_PATH}/keyword_domain_classification_batch${i}.json`);
      if (batchData && batchData.keywords) {
        batchData.keywords.forEach(item => {
          if (item.keyword && item.domain && item.domain.trim() !== '') {
            // 批次文件覆盖主文件（如果存在重复）
            map[item.keyword.toLowerCase()] = item.domain;
            map[item.keyword] = item.domain;
            totalLoaded++;
          }
        });
      }
    } catch (error) {
      // 批次文件不存在时忽略错误
      break;
    }
  }
  
  if (totalLoaded > 0) {
    console.log(`已加载 ${totalLoaded} 个关键词的手动分类（包含主文件和批次文件）`);
  } else {
    console.warn('关键词分类文件加载失败或为空');
  }
  
  return map;
}

/**
 * 获取Attention网络数据（从Stage3）
 */
export async function getAttentionNetwork() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage3.json`);
  return data?.attention_network || {};
}

/**
 * 获取Stage9网络关系板数据
 */
export async function getStage9NetworkData() {
  // 优先使用v3数据
  try {
    const v3Data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage9_network_v3.json`);
    if (v3Data && Object.keys(v3Data).length > 0) {
      return v3Data;
    }
  } catch (e) {
    console.warn('v3数据加载失败，尝试加载旧版本:', e);
  }
  // 回退到旧版本
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage9_network.json`);
  return data || {};
}

/**
 * 获取核心论文引用增长数据
 */
export async function getCorePaperCitationGrowth() {
  const data = await getStage9NetworkData();
  // v3数据格式：core_paper_citation_growth
  return data?.core_paper_citation_growth || {};
}

/**
 * 获取Stage9网络数据中的论文节点
 */
export async function getStage9PaperNodes() {
  // v3数据：从attention_network_metadata.json获取
  try {
    const metadata = await getAttentionNetworkMetadata();
    if (metadata && metadata.paper_nodes) {
      return metadata.paper_nodes;
    }
  } catch (e) {
    console.warn('从metadata获取论文节点失败，尝试从stage9数据获取:', e);
  }
  // 回退到旧版本
  const data = await getStage9NetworkData();
  return data?.network_data?.paper_nodes || [];
}

/**
 * 获取Stage9网络数据中的引用边
 */
export async function getStage9CitationEdges() {
  const data = await getStage9NetworkData();
  return data?.network_data?.citation_edges || [];
}

/**
 * 获取Stage9网络数据中的合著边
 */
export async function getStage9CoauthorEdges() {
  const data = await getStage9NetworkData();
  // v3数据格式：author_coauthorship.edges
  if (data?.author_coauthorship?.edges) {
    return data.author_coauthorship.edges;
  }
  // 回退到旧版本
  return data?.network_data?.coauthor_edges || [];
}

/**
 * 获取Stage9网络数据中的论文相似度
 */
export async function getStage9PaperSimilarities() {
  const data = await getStage9NetworkData();
  // v3数据格式：paper_similarities
  if (data?.paper_similarities) {
    return data.paper_similarities;
  }
  // 回退到旧版本
  return data?.network_data?.paper_similarities || {};
}

/**
 * 获取相似论文的详细信息（v4数据）
 */
export async function getSimilarPaperDetails() {
  try {
    const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage9_similar_papers_details.json`);
    return data?.similar_paper_details || {};
  } catch (e) {
    console.warn('加载相似论文详细信息失败:', e);
    return {};
  }
}

/**
 * 获取Stage9网络数据中的论文主题关联
 */
export async function getStage9PaperTopicAffinity() {
  const data = await getStage9NetworkData();
  // v3数据格式：paper_topic_affinity
  if (data?.paper_topic_affinity) {
    return data.paper_topic_affinity;
  }
  // 回退到旧版本
  return data?.network_data?.paper_topic_affinity || {};
}

/**
 * 获取Stage9网络数据中的关键词聚类
 */
export async function getStage9KeywordClusters() {
  const data = await getStage9NetworkData();
  return data?.keyword_clusters || {};
}

/**
 * 获取作者合著边数据（从Stage9）
 */
export async function getAuthorCoauthorEdges() {
  return await getStage9CoauthorEdges();
}

/**
 * 获取作者指标数据
 */
export async function getAuthorMetrics() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage3.json`);
  return data?.author_metrics || {};
}

/**
 * 获取论文相似度数据（从Stage9）
 */
export async function getPaperSimilarities() {
  return await getStage9PaperSimilarities();
}

/**
 * 获取Attention网络元数据（从part3-meta生成的新格式）
 */
export async function getAttentionNetworkMetadata() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/attention_network_metadata.json`);
  return data || {};
}

/**
 * ========== Stage10 数据服务 ==========
 */

/**
 * 获取Stage10影响力传播数据
 */
export async function getStage10InfluenceData() {
  const data = await loadJSONFile(`${DATA_BASE_PATH}/precomputed_stage10_influence.json`);
  return data || {};
}

/**
 * 获取关键论文引用爆发时间序列数据
 */
export async function getCitationTimeseries() {
  const data = await getStage10InfluenceData();
  return data?.citation_timeseries || {};
}

/**
 * 获取引用传播增强数据
 */
export async function getCitationPropagationEnhanced() {
  const data = await getStage10InfluenceData();
  return data?.citation_propagation_enhanced || {};
}

/**
 * 获取帕累托增强分析数据
 */
export async function getParetoEnhanced() {
  const data = await getStage10InfluenceData();
  return data?.pareto_enhanced || {};
}

/**
 * 获取期刊箱线图数据
 */
export async function getVenueBoxplot() {
  const data = await getStage10InfluenceData();
  return data?.venue_boxplot || {};
}

/**
 * 获取突现主题雷达图数据
 */
export async function getBurstRadar() {
  const data = await getStage10InfluenceData();
  return data?.burst_radar || {};
}

/**
 * 获取作者机构流动增强数据
 */
export async function getAuthorOrgFlowsEnhanced() {
  const data = await getStage10InfluenceData();
  return data?.author_org_flows_enhanced || {};
}

/**
 * 获取作者雷达画像数据
 */
export async function getAuthorRadarProfile() {
  const data = await getStage10InfluenceData();
  return data?.author_radar_profile || {};
}

/**
 * 获取团队规模演化数据
 */
export async function getTeamSizeEvolution() {
  const data = await getStage10InfluenceData();
  return data?.team_size_evolution || {};
}

/**
 * 获取核心-边缘双环合作网络数据
 */
export async function getCooperationNetworkDoubleRing() {
  const data = await getStage10InfluenceData();
  return data?.cooperation_network_double_ring || {};
}

/**
 * 获取跨机构合作模式和弦热力图数据
 */
export async function getOrgCollabChordHeatmap() {
  const data = await getStage10InfluenceData();
  return data?.org_collab_chord_heatmap || {};
}

/**
 * ========== Stage11 数据服务 ==========
 */

async function getStage11Data() {
  return await loadJSONFile(STAGE11_FILE);
}

export async function getStage11GalaxyData() {
  const data = await getStage11Data();
  return data?.galaxy_3d || {};
}

export async function getStage11SankeyData() {
  const data = await getStage11Data();
  return data?.sankey_flow || {};
}

export async function getStage11SpatiotemporalData() {
  const data = await getStage11Data();
  return data?.spatiotemporal_flow || {};
}

export async function getStage11ParetoData() {
  const data = await getStage11Data();
  return data?.pareto_3d || {};
}

export async function getStage11OrbitData() {
  const data = await getStage11Data();
  return data?.orbit_chart || {};
}

