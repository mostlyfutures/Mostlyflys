<script lang="ts">
  import { page } from '$app/stores';
  import { onMount } from 'svelte';
  import { storjService } from '$lib/services/storj';
  import { authStore } from '$lib/stores/auth';
  import { get } from 'svelte/store';

  let shareId = '';
  let sharedFile: any = null;
  let isLoading = true;
  let error = '';
  let isDownloading = false;
  let downloadProgress = 0;
  let requiresAuth = false;
  let accessCode = '';
  let showAccessForm = false;

  $: shareId = $page.params.id;

  onMount(async () => {
    await loadSharedFile();
  });

  async function loadSharedFile() {
    try {
      isLoading = true;
      error = '';

      // In a real implementation, you'd decode the share ID to get file details
      // For now, we'll simulate shared file loading
      const response = await fetch(`/api/share/${shareId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        if (response.status === 401) {
          requiresAuth = true;
          showAccessForm = true;
        } else if (response.status === 404) {
          error = 'Shared file not found or link has expired';
        } else {
          error = 'Failed to load shared file';
        }
        return;
      }

      sharedFile = await response.json();
    } catch (err) {
      console.error('Error loading shared file:', err);
      error = 'Failed to load shared file';
    } finally {
      isLoading = false;
    }
  }

  async function downloadSharedFile() {
    if (!sharedFile || isDownloading) return;

    try {
      isDownloading = true;
      downloadProgress = 0;

      const response = await fetch(`/api/share/${shareId}/download`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          accessCode: accessCode || undefined
        })
      });

      if (!response.ok) {
        if (response.status === 401) {
          error = 'Invalid access code';
          return;
        }
        throw new Error('Download failed');
      }

      // Stream the file download with progress
      const reader = response.body?.getReader();
      const contentLength = parseInt(response.headers.get('Content-Length') || '0');
      let receivedLength = 0;
      const chunks = [];

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          chunks.push(value);
          receivedLength += value.length;
          downloadProgress = (receivedLength / contentLength) * 100;
        }
      }

      // Create blob and download
      const blob = new Blob(chunks);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = sharedFile.originalName;
      a.click();
      URL.revokeObjectURL(url);

    } catch (err) {
      console.error('Download error:', err);
      error = 'Download failed. Please try again.';
    } finally {
      isDownloading = false;
      downloadProgress = 0;
    }
  }

  async function submitAccessCode() {
    if (!accessCode.trim()) {
      error = 'Please enter the access code';
      return;
    }

    showAccessForm = false;
    await loadSharedFile();
  }

  function formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  function formatDate(dateString: string): string {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(dateString));
  }
</script>

<svelte:head>
  <title>Shared File - Mostlyflys</title>
  <meta name="description" content="Access shared file on Mostlyflys" />
</svelte:head>

<div class="min-h-screen bg-gray-50 py-12">
  <div class="container mx-auto px-4">
    <div class="max-w-2xl mx-auto">
      <!-- Header -->
      <div class="text-center mb-8">
        <h1 class="text-3xl font-bold text-gray-900 mb-2">Shared File</h1>
        <p class="text-gray-600">Someone has shared a file with you on Mostlyflys</p>
      </div>

      <!-- Loading State -->
      {#if isLoading}
        <div class="bg-white rounded-lg shadow-sm p-8 text-center">
          <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-base-600 mx-auto mb-4"></div>
          <p class="text-gray-600">Loading shared file...</p>
        </div>
      
      <!-- Error State -->
      {:else if error}
        <div class="bg-white rounded-lg shadow-sm p-8 text-center">
          <div class="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg class="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z"/>
            </svg>
          </div>
          <h3 class="text-lg font-semibold text-gray-900 mb-2">Cannot Access File</h3>
          <p class="text-gray-600 mb-6">{error}</p>
          <button 
            class="btn-primary"
            on:click={() => window.location.href = '/'}
          >
            Go to Mostlyflys
          </button>
        </div>

      <!-- Access Code Required -->
      {:else if showAccessForm}
        <div class="bg-white rounded-lg shadow-sm p-8">
          <div class="text-center mb-6">
            <div class="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg class="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
              </svg>
            </div>
            <h3 class="text-lg font-semibold text-gray-900 mb-2">Access Code Required</h3>
            <p class="text-gray-600">This file is protected. Please enter the access code provided by the sender.</p>
          </div>

          <form on:submit|preventDefault={submitAccessCode} class="space-y-4">
            <div>
              <label for="accessCode" class="block text-sm font-medium text-gray-700 mb-2">
                Access Code
              </label>
              <input
                id="accessCode"
                type="text"
                bind:value={accessCode}
                placeholder="Enter access code"
                class="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-base-500 focus:border-base-500"
                required
              />
            </div>

            {#if error}
              <div class="text-red-600 text-sm">{error}</div>
            {/if}

            <button type="submit" class="w-full btn-primary">
              Access File
            </button>
          </form>
        </div>

      <!-- File Display -->
      {:else if sharedFile}
        <div class="bg-white rounded-lg shadow-sm overflow-hidden">
          <!-- File Header -->
          <div class="p-6 border-b border-gray-200">
            <div class="flex items-start justify-between">
              <div class="flex items-center space-x-3">
                <div class="w-12 h-12 bg-base-100 rounded-lg flex items-center justify-center">
                  <svg class="w-6 h-6 text-base-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                  </svg>
                </div>
                <div>
                  <h2 class="text-xl font-semibold text-gray-900">{sharedFile.originalName}</h2>
                  <p class="text-sm text-gray-600">Shared by {sharedFile.sharedBy}</p>
                </div>
              </div>
              
              <div class="text-right text-sm text-gray-500">
                <div>Size: {formatFileSize(sharedFile.size)}</div>
                <div>Shared: {formatDate(sharedFile.sharedAt)}</div>
                {#if sharedFile.expiresAt}
                  <div>Expires: {formatDate(sharedFile.expiresAt)}</div>
                {/if}
              </div>
            </div>
          </div>

          <!-- File Actions -->
          <div class="p-6">
            {#if sharedFile.description}
              <div class="mb-6">
                <h3 class="text-sm font-medium text-gray-700 mb-2">Description</h3>
                <p class="text-gray-600">{sharedFile.description}</p>
              </div>
            {/if}

            <!-- Download Section -->
            <div class="space-y-4">
              {#if isDownloading}
                <div>
                  <div class="flex justify-between items-center mb-2">
                    <span class="text-sm font-medium text-gray-700">Downloading...</span>
                    <span class="text-sm text-gray-500">{Math.round(downloadProgress)}%</span>
                  </div>
                  <div class="bg-gray-200 rounded-full h-2">
                    <div 
                      class="bg-base-600 h-2 rounded-full transition-all duration-300"
                      style="width: {downloadProgress}%"
                    ></div>
                  </div>
                </div>
              {:else}
                <button 
                  class="w-full btn-primary text-lg py-3"
                  on:click={downloadSharedFile}
                >
                  <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 10v6m0 0l-3-3m3 3l3-3M3 17V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
                  </svg>
                  Download File
                </button>
              {/if}

              <!-- File Preview (if supported) -->
              {#if sharedFile.mimeType?.startsWith('image/')}
                <div class="border-2 border-dashed border-gray-300 rounded-lg p-4">
                  <p class="text-center text-gray-500">Image preview would appear here</p>
                </div>
              {:else if sharedFile.mimeType?.startsWith('text/')}
                <div class="border-2 border-dashed border-gray-300 rounded-lg p-4">
                  <p class="text-center text-gray-500">Text preview would appear here</p>
                </div>
              {/if}
            </div>
          </div>

          <!-- Footer -->
          <div class="bg-gray-50 px-6 py-4">
            <div class="flex items-center justify-between">
              <div class="text-sm text-gray-500">
                Powered by <span class="font-semibold text-base-600">Mostlyflys</span>
              </div>
              <a href="/" class="text-sm text-base-600 hover:text-base-700 font-medium">
                Create your own account →
              </a>
            </div>
          </div>
        </div>
      {/if}
    </div>
  </div>
</div>

<style>
  .btn-primary {
    @apply bg-base-600 hover:bg-base-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors duration-200 flex items-center justify-center;
  }
</style>