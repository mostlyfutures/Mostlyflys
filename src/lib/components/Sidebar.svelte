<script lang="ts">
  import { authStore } from '../stores/auth.js';
  import { page } from '$app/stores';
  import type { UserProfile } from '$lib/auth/types';
  
  export let user: UserProfile | null = null;
  export let currentPath: string = '';
  
  $: currentPath = $page.url.pathname;
  
  const menuItems = [
    { icon: '🏠', label: 'Home', href: '/' },
    { icon: '📁', label: 'My Files', href: '/files' },
    { icon: '⬆️', label: 'Upload', href: '/upload' },
    { icon: '📤', label: 'Shared', href: '/shared' },
    { icon: '🗑️', label: 'Trash', href: '/trash' },
    { icon: '⚙️', label: 'Settings', href: '/settings' }
  ];
</script>

<aside class="sidebar">
  <div class="sidebar-content">
    <!-- Storage Usage -->
    <div class="storage-usage">
      <div class="storage-header">
        <span class="storage-icon">💾</span>
        <span class="storage-title">Storage</span>
      </div>
      <div class="storage-bar">
        <div class="storage-progress" style="width: 35%"></div>
      </div>
      <div class="storage-text">
        2.1 GB of 6 GB used
      </div>
      <button class="upgrade-btn">Upgrade</button>
    </div>

    <!-- Navigation Menu -->
    <nav class="sidebar-nav">
      {#each menuItems as item}
        <a 
          href={item.href} 
          class="nav-item {currentPath === item.href ? 'active' : ''}"
        >
          <span class="nav-icon">{item.icon}</span>
          <span class="nav-label">{item.label}</span>
        </a>
      {/each}
    </nav>

    <!-- Quick Actions -->
    <div class="quick-actions">
      <button class="quick-action-btn primary">
        <span>⬆️</span>
        Upload Files
      </button>
      <button class="quick-action-btn secondary">
        <span>📁</span>
        New Folder
      </button>
    </div>

    <!-- Recent Activity -->
    <div class="recent-activity">
      <h4>Recent</h4>
      <div class="recent-item">
        <span class="file-icon">📄</span>
        <div class="file-info">
          <div class="file-name">document.pdf</div>
          <div class="file-time">2 hours ago</div>
        </div>
      </div>
      <div class="recent-item">
        <span class="file-icon">🖼️</span>
        <div class="file-info">
          <div class="file-name">photo.jpg</div>
          <div class="file-time">Yesterday</div>
        </div>
      </div>
    </div>
  </div>
</aside>

<style>
  .sidebar {
    width: 280px;
    height: 100vh;
    background: #f8f9fa;
    border-right: 1px solid #e1e5e9;
    overflow-y: auto;
    position: fixed;
    left: 0;
    top: 60px;
    z-index: 10;
  }

  .sidebar-content {
    padding: 24px 16px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .storage-usage {
    background: white;
    padding: 16px;
    border-radius: 8px;
    border: 1px solid #e1e5e9;
  }

  .storage-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
  }

  .storage-icon {
    font-size: 16px;
  }

  .storage-title {
    font-weight: 600;
    color: #1d2d35;
  }

  .storage-bar {
    width: 100%;
    height: 8px;
    background: #e1e5e9;
    border-radius: 4px;
    overflow: hidden;
    margin-bottom: 8px;
  }

  .storage-progress {
    height: 100%;
    background: linear-gradient(90deg, #0061ff, #0052d4);
    transition: width 0.3s ease;
  }

  .storage-text {
    font-size: 12px;
    color: #758590;
    margin-bottom: 12px;
  }

  .upgrade-btn {
    width: 100%;
    padding: 8px 16px;
    background: #0061ff;
    color: white;
    border: none;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 0.2s ease;
  }

  .upgrade-btn:hover {
    background: #0052d4;
  }

  .sidebar-nav {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .nav-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    color: #758590;
    text-decoration: none;
    border-radius: 8px;
    transition: all 0.2s ease;
    font-size: 14px;
  }

  .nav-item:hover {
    background: white;
    color: #1d2d35;
  }

  .nav-item.active {
    background: #e3f2fd;
    color: #0061ff;
    font-weight: 600;
  }

  .nav-icon {
    font-size: 16px;
    width: 20px;
    text-align: center;
  }

  .quick-actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .quick-action-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 16px;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .quick-action-btn.primary {
    background: #0061ff;
    color: white;
  }

  .quick-action-btn.primary:hover {
    background: #0052d4;
    transform: translateY(-1px);
  }

  .quick-action-btn.secondary {
    background: white;
    color: #1d2d35;
    border: 1px solid #e1e5e9;
  }

  .quick-action-btn.secondary:hover {
    background: #f8f9fa;
    border-color: #d0d7de;
  }

  .recent-activity h4 {
    margin: 0 0 12px 0;
    font-size: 14px;
    font-weight: 600;
    color: #1d2d35;
  }

  .recent-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 0;
    border-bottom: 1px solid #f1f3f4;
  }

  .recent-item:last-child {
    border-bottom: none;
  }

  .file-icon {
    font-size: 16px;
    width: 20px;
    text-align: center;
  }

  .file-info {
    flex: 1;
    min-width: 0;
  }

  .file-name {
    font-size: 13px;
    color: #1d2d35;
    font-weight: 500;
    truncate: true;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .file-time {
    font-size: 11px;
    color: #758590;
    margin-top: 2px;
  }

  @media (max-width: 768px) {
    .sidebar {
      transform: translateX(-100%);
      transition: transform 0.3s ease;
    }

    .sidebar.open {
      transform: translateX(0);
    }
  }
</style>