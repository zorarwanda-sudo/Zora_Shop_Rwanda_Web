'use client';

import React, { useState, useEffect } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function AdminReportsPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/stats')
      .then((r) => r.json())
      .then((d) => {
        if (d.stats) setStats(d.stats);
      })
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  const chartLabels = stats?.salesChart?.labels || ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'];
  const chartValues = stats?.salesChart?.data || [142000, 198000, 265000, 340000, 420000, stats?.totalRevenue || 512000];

  const lineData = {
    labels: chartLabels,
    datasets: [
      {
        label: 'Revenue (FRW)',
        data: chartValues,
        borderColor: '#012a5e',
        backgroundColor: 'rgba(1, 42, 94, 0.1)',
        borderWidth: 3,
        pointBackgroundColor: '#fb7c00',
        pointBorderColor: '#ffffff',
        pointRadius: 5,
        fill: true,
        tension: 0.4,
      },
    ],
  };

  const barData = {
    labels: stats?.topSellingProducts?.map((p: any) => p.name.substring(0, 14)) || ['Air Force', 'Laptop Stand', 'Vacuum', 'Gym Gloves', 'Tablet'],
    datasets: [
      {
        label: 'Units Sold',
        data: stats?.topSellingProducts?.map((p: any) => p.sold) || [38, 25, 20, 15, 10],
        backgroundColor: 'rgba(251, 124, 0, 0.85)',
        borderRadius: 8,
      },
    ],
  };

  return (
    <div className="admin-page-container">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <div>
          <h2 className="admin-page-title m-0" style={{ fontFamily: "'Playfair Display', serif", color: 'var(--primary)', fontWeight: 700 }}>
            <i className="fas fa-chart-line me-2 text-accent"></i> Reports & Analytics
          </h2>
          <small className="text-muted">Financial metrics, top product demand, and monthly revenue performance.</small>
        </div>
      </div>

      <div className="row g-4 mb-4">
        <div className="col-lg-7">
          <div className="dashboard-card">
            <div className="section-head">Revenue Growth Trend</div>
            <div style={{ height: '300px' }}>
              <Line data={lineData} options={{ responsive: true, maintainAspectRatio: false }} />
            </div>
          </div>
        </div>

        <div className="col-lg-5">
          <div className="dashboard-card">
            <div className="section-head">Top Products Demand</div>
            <div style={{ height: '300px' }}>
              <Bar data={barData} options={{ responsive: true, maintainAspectRatio: false }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
