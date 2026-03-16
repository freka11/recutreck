import { db } from '@/lib/firebase-admin';

// Simple in-memory cache for lambdas
let summaryCache: { data: any, timestamp: number } | null = null;
const CACHE_TTL_MS = 60 * 1000; // 60 seconds

export async function getDashboardSummary() {
  if (summaryCache && (Date.now() - summaryCache.timestamp < CACHE_TTL_MS)) {
    return summaryCache.data;
  }

  // Try to read precomputed analytics
  const precomputedDoc = await db.collection('analytics_summary').doc('global').get();
  
  let totalPositions = 0;
  let pendingVacancies = 0;

  if (precomputedDoc.exists) {
    const data = precomputedDoc.data()!;
    totalPositions = data.totalPositions || 0;
    pendingVacancies = data.pendingPositions || 0;
  } else {
    // Fallback to manual calculation if precomputed doc isn't seeded
    const positionsSnapshot = await db.collection('positions').get();
    totalPositions = positionsSnapshot.docs.reduce((sum, doc) => sum + (doc.data().targetCount || 0), 0);
    
    const pendingSnapshot = await db.collection('vacancies').where('status', '==', 'pending').get();
    pendingVacancies = pendingSnapshot.size;
  }
  
  const vacanciesSnapshot = await db.collection('vacancies').where('status', '==', 'pending').get();
  let latestAgeMs = 0;

  vacanciesSnapshot.docs.forEach(doc => {
    const data = doc.data();
    if (data.status === 'pending') {
      const ageMs = Date.now() - (data.createdAt || Date.now());
      latestAgeMs += ageMs;
    }
  });

  const averageVacancyAgeDays = pendingVacancies > 0 
    ? Math.floor((latestAgeMs / pendingVacancies) / (1000 * 60 * 60 * 24))
    : 0;

  const result = {
    totalPositions,
    filledPositions: totalPositions - pendingVacancies,
    pendingVacancies,
    fillRate: totalPositions === 0 ? 0 : Math.round(((totalPositions - pendingVacancies) / totalPositions) * 100),
    averageVacancyAgeDays
  };

  summaryCache = { data: result, timestamp: Date.now() };
  return result;
}

export async function getBranchPerformance() {
  const positionsSnapshot = await db.collection('positions').get();
  const vacanciesSnapshot = await db.collection('vacancies').get();
  const branchesSnapshot = await db.collection('branches').get();

  const branchesMap = new Map();
  branchesSnapshot.docs.forEach(doc => {
    branchesMap.set(doc.data().branchId, doc.data().branchName);
  });

  const branchStats: Record<string, any> = {};

  positionsSnapshot.docs.forEach(doc => {
    const data = doc.data();
    if (!branchStats[data.branchId]) {
      branchStats[data.branchId] = { 
        branchId: data.branchId,
        branchName: branchesMap.get(data.branchId) || data.branchId, 
        totalPositions: 0, 
        filled: 0, 
        pending: 0, 
        fillRate: 0 
      };
    }
    branchStats[data.branchId].totalPositions += (data.targetCount || 0);
  });

  vacanciesSnapshot.docs.forEach(doc => {
    const data = doc.data();
    if (data.status === 'pending') {
      if (branchStats[data.branchId]) {
        branchStats[data.branchId].pending += 1;
      }
    }
  });

  return Object.values(branchStats).map((stat: any) => {
    stat.filled = stat.totalPositions - stat.pending;
    stat.fillRate = stat.totalPositions === 0 ? 0 : Math.round((stat.filled / stat.totalPositions) * 100);
    return stat;
  });
}

export async function getTeachingVsNonTeachingTrend() {
  const positionsSnapshot = await db.collection('positions').get();
  const vacanciesSnapshot = await db.collection('vacancies').get();

  const stats = {
    teaching: { total: 0, pending: 0, filled: 0, fillRate: 0 },
    'non-teaching': { total: 0, pending: 0, filled: 0, fillRate: 0 },
  };

  const posTypeMap = new Map();

  positionsSnapshot.docs.forEach(doc => {
    const data = doc.data();
    const type = data.type as 'teaching' | 'non-teaching';
    posTypeMap.set(data.positionId, type);
    
    if (stats[type]) {
      stats[type].total += (data.targetCount || 0);
    }
  });

  vacanciesSnapshot.docs.forEach(doc => {
    const data = doc.data();
    const type = posTypeMap.get(data.positionId);
    
    if (type && stats[type] && data.status === 'pending') {
      stats[type].pending += 1;
    }
  });

  // Calculate filled and fill rates
  (['teaching', 'non-teaching'] as const).forEach(type => {
    stats[type].filled = stats[type].total - stats[type].pending;
    stats[type].fillRate = stats[type].total === 0 ? 0 : Math.round((stats[type].filled / stats[type].total) * 100);
  });

  return stats;
}

export async function getVacancyAging() {
  const vacanciesSnapshot = await db.collection('vacancies').where('status', '==', 'pending').get();
  
  const agingGroups = {
    '0-7': 0,
    '8-14': 0,
    '15-30': 0,
    '30+': 0,
  };

  vacanciesSnapshot.docs.forEach(doc => {
    const data = doc.data();
    const ageMs = Date.now() - (data.createdAt || Date.now());
    const ageDays = Math.floor(ageMs / (1000 * 60 * 60 * 24));
    
    if (ageDays <= 7) agingGroups['0-7']++;
    else if (ageDays <= 14) agingGroups['8-14']++;
    else if (ageDays <= 30) agingGroups['15-30']++;
    else agingGroups['30+']++;
  });

  return agingGroups;
}

export async function getActivityFeed(limit: number = 20) {
  const logsSnapshot = await db.collection('audit_logs')
    .where('action', '==', 'vacancy_update')
    .orderBy('timestamp', 'desc')
    .limit(limit)
    .get();

  return logsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

