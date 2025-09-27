<script lang="ts">
  import { onMount } from 'svelte';
  import { authStore } from '$lib/stores/auth';
  import { storjService } from '$lib/services/storj';
  import { get } from 'svelte/store';
  import type { FileMetadata } from '$lib/auth/types';

  let files: FileMetadata[] = [];
  let isLoading = true;
  let uploadProgress = 0;
  let isUploading = false;
  let dragActive = false;
  let selectedFiles: File[] = [];

  // Reactive statements
  $: user = $authStore.user;
  $: isAuthenticated = $authStore.isAuthenticated;

  onMount(async () => {
    if (isAuthenticated && user) {
      await loadUserFiles();
    }
    isLoading = false;
  });

  async function loadUserFiles() {
    try {
      if (!user) return;
      const userPath = user.authMethod === 'web3' ? user.address! : user.email!;
      files = await storjService.listFiles(userPath);
    } catch (error) {
      console.error('Error loading files:', error);
    }
  }

  function handleDragOver(event: DragEvent) {
    event.preventDefault();
    dragActive = true;
  }

  function handleDragLeave() {
    dragActive = false;
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    dragActive = false;
    
    const droppedFiles = Array.from(event.dataTransfer?.files || []);
    selectedFiles = [...selectedFiles, ...droppedFiles];
  }

  function handleFileSelect(event: Event) {
    const target = event.target as HTMLInputElement;
    if (target.files) {
      selectedFiles = Array.from(target.files);
    }
  }

  async function uploadFiles() {
    if (!user || selectedFiles.length === 0) return;

    isUploading = true;
    uploadProgress = 0;

    try {
      const userPath = user.authMethod === 'web3' ? user.address! : user.email!;
      
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        
        await storjService.uploadFile(
          file,
          userPath,
          (progress) => {
            uploadProgress = ((i + progress) / selectedFiles.length) * 100;
          }
        );
      }

      // Reload files after upload
      await loadUserFiles();
      selectedFiles = [];
    } catch (error) {
      console.error('Upload error:', error);
      alert('Upload failed. Please try again.');
    } finally {
      isUploading = false;
      uploadProgress = 0;
    }
  }

  async function downloadFile(fileMetadata: FileMetadata) {
    try {
      if (!user) return;
      const userPath = user.authMethod === 'web3' ? user.address! : user.email!;
      
      const blob = await storjService.downloadFile(fileMetadata.path, userPath);
      
      // Create download link
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileMetadata.originalName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Download error:', error);
      alert('Download failed. Please try again.');
    }
  }

  async function deleteFile(fileMetadata: FileMetadata) {
    if (!confirm(`Delete "${fileMetadata.originalName}"?`)) return;

    try {
      if (!user) return;
      const userPath = user.authMethod === 'web3' ? user.address! : user.email!;
      
      await storjService.deleteFile(fileMetadata.path, userPath);
      await loadUserFiles();
    } catch (error) {
      console.error('Delete error:', error);
      alert('Delete failed. Please try again.');
    }
  }

  function formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  function formatDate(date: Date): string {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }
</script>

<svelte:head>
  <title>Mostlyflys - Decentralized Storage</title>
  <meta name="description" content="Secure, decentralized file storage on Storj with Base blockchain anchoring" />
</svelte:head>

{#if !isAuthenticated}
  <!-- Landing Page -->
  <div class="min-h-screen bg-gradient-to-br from-base-50 to-storj-50">
    <div class="container mx-auto px-4 py-16">
      <div class="text-center mb-16">
        <h1 class="text-5xl font-bold text-gray-900 mb-6">
          Welcome to <span class="text-base-600">Mostlyflys</span>
        </h1>
        <p class="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
          The decentralized Dropbox replica. Store your files securely on Storj with Base blockchain anchoring. 
          Your data, truly owned by you.
        </p>
        <div class="flex justify-center space-x-4">
          <button class="btn-primary">
            Get Started
          </button>
          <button class="btn-secondary">
            Learn More
          </button>
        </div>
      </div>

      <!-- Features Grid -->
      <div class="grid md:grid-cols-3 gap-8 mb-16">
        <div class="bg-white rounded-xl p-8 shadow-lg">
          <div class="w-12 h-12 bg-base-100 rounded-lg flex items-center justify-center mb-4">
            <svg class="w-6 h-6 text-base-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
            </svg>
          </div>
          <h3 class="text-xl font-semibold mb-2">Decentralized Storage</h3>
          <p class="text-gray-600">Files stored on Storj network with 99.999999999% durability. No single point of failure.</p>
        </div>

        <div class="bg-white rounded-xl p-8 shadow-lg">
          <div class="w-12 h-12 bg-storj-100 rounded-lg flex items-center justify-center mb-4">
            <svg class="w-6 h-6 text-storj-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
            </svg>
          </div>
          <h3 class="text-xl font-semibold mb-2">Blockchain Anchored</h3>
          <p class="text-gray-600">All file hashes anchored on Base blockchain for immutable proof of ownership and integrity.</p>
        </div>

        <div class="bg-white rounded-xl p-8 shadow-lg">
          <div class="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
            <svg class="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"/>
            </svg>
          </div>
          <h3 class="text-xl font-semibold mb-2">End-to-End Encrypted</h3>
          <p class="text-gray-600">AES-256 encryption with keys derived from your wallet. Only you can decrypt your files.</p>
        </div>
      </div>

      <!-- Multi-Auth Options -->
      <div class="bg-white rounded-xl p-8 shadow-lg max-w-md mx-auto">
        <h3 class="text-2xl font-semibold mb-6 text-center">Choose Your Sign-In Method</h3>
        <div class="space-y-4">
          <button class="w-full btn-primary flex items-center justify-center space-x-2">
            <svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 0C5.374 0 0 5.374 0 12s5.374 12 12 12 12-5.374 12-12S18.626 0 12 0zm5.568 8.16c-.169 1.858-.896 3.433-2.172 4.72-1.276 1.287-2.858 1.93-4.746 1.93-1.65 0-3.053-.484-4.21-1.452L6.402 9.61c.42-1.018 1.08-1.807 1.98-2.368.9-.561 1.896-.841 2.988-.841 1.398 0 2.595.44 3.59 1.32l-1.452 1.452c-.561-.42-1.243-.63-2.046-.63-.925 0-1.696.286-2.313.858-.617.572-.926 1.328-.926 2.268 0 .952.309 1.713.926 2.283.617.57 1.388.855 2.313.855.729 0 1.36-.18 1.893-.54.533-.36.905-.86 1.116-1.5H12v-1.96h5.568z"/>
            </svg>
            <span>Continue with Google</span>
          </button>
          
          <button class="w-full btn-secondary flex items-center justify-center space-x-2">
            <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fill-rule="evenodd" d="M14.243 5.757a6 6 0 10-.986 9.284 1 1 0 111.087 1.678A8 8 0 1118 10a3 3 0 01-4.8 2.401A4 4 0 1114 10a1 1 0 102 0c0-1.537-.586-3.07-1.757-4.243zM12 10a2 2 0 10-4 0 2 2 0 004 0z" clip-rule="evenodd"/>
            </svg>
            <span>Continue with Email</span>
          </button>
          
          <button class="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 px-4 rounded-lg transition-all duration-200 flex items-center justify-center space-x-2">
            <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 0c6.627 0 12 5.373 12 12 0 5.99-4.388 10.954-10.123 11.774-.706-.152-1.415-.397-2.05-.747-.635-.35-1.214-.798-1.714-1.329C7.438 20.36 6 18.335 6 16c0-1.657.672-3.157 1.757-4.243C8.843 10.672 10.343 10 12 10s3.157.672 4.243 1.757C17.328 12.843 18 14.343 18 16c0 2.335-1.438 4.36-3.113 5.698-.5.531-1.079.979-1.714 1.329-.635.35-1.344.595-2.05.747C5.612 22.954 1.224 17.99 1.224 12 1.224 5.373 6.597 0 13.224 0H12z"/>
            </svg>
            <span>Connect Wallet (Web3)</span>
          </button>
        </div>
      </div>
    </div>
  </div>
{:else}
  <!-- Authenticated Dashboard -->
  <div class="min-h-screen bg-gray-50">
    <div class="container mx-auto px-4 py-8">
      <!-- Welcome Header -->
      <div class="bg-white rounded-lg shadow-sm p-6 mb-8">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="text-3xl font-bold text-gray-900">
              Welcome back, {user?.name || user?.email || user?.address?.slice(0, 8) + '...'}
            </h1>
            <p class="text-gray-600 mt-1">
              Manage your decentralized files securely
            </p>
          </div>
          <div class="text-right">
            <div class="text-sm text-gray-500">Storage Used</div>
            <div class="text-2xl font-bold text-base-600">
              {formatFileSize(files.reduce((acc, f) => acc + f.size, 0))} / 5GB
            </div>
          </div>
        </div>
      </div>

      <!-- Upload Area -->
      <div class="bg-white rounded-lg shadow-sm p-6 mb-8">
        <h2 class="text-xl font-semibold mb-4">Upload Files</h2>
        
        <div
          class="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center transition-colors duration-200 {dragActive ? 'border-base-500 bg-base-50' : 'hover:border-gray-400'}"
          on:dragover={handleDragOver}
          on:dragleave={handleDragLeave}
          on:drop={handleDrop}
        >
          {#if selectedFiles.length > 0}
            <div class="space-y-2">
              {#each selectedFiles as file}
                <div class="flex items-center justify-between bg-gray-50 p-2 rounded">
                  <span class="text-sm font-medium">{file.name}</span>
                  <span class="text-xs text-gray-500">{formatFileSize(file.size)}</span>
                </div>
              {/each}
              
              {#if isUploading}
                <div class="mt-4">
                  <div class="bg-gray-200 rounded-full h-2 mb-2">
                    <div 
                      class="bg-base-600 h-2 rounded-full transition-all duration-300"
                      style="width: {uploadProgress}%"
                    ></div>
                  </div>
                  <p class="text-sm text-gray-600">Uploading... {Math.round(uploadProgress)}%</p>
                </div>
              {:else}
                <div class="flex space-x-4 mt-4">
                  <button 
                    class="btn-primary" 
                    on:click={uploadFiles}
                  >
                    Upload Files
                  </button>
                  <button 
                    class="btn-secondary" 
                    on:click={() => selectedFiles = []}
                  >
                    Clear
                  </button>
                </div>
              {/if}
            </div>
          {:else}
            <div class="space-y-4">
              <svg class="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48">
                <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              <div>
                <p class="text-lg font-medium text-gray-900">Drop files here</p>
                <p class="text-gray-500">or click to browse</p>
              </div>
              <label class="cursor-pointer">
                <input 
                  type="file" 
                  multiple 
                  class="hidden"
                  on:change={handleFileSelect}
                  accept="*/*"
                />
                <span class="btn-primary">Choose Files</span>
              </label>
            </div>
          {/if}
        </div>
      </div>

      <!-- Files List -->
      <div class="bg-white rounded-lg shadow-sm">
        <div class="p-6 border-b border-gray-200">
          <h2 class="text-xl font-semibold">Your Files</h2>
        </div>
        
        {#if isLoading}
          <div class="p-8 text-center">
            <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-base-600 mx-auto"></div>
            <p class="text-gray-500 mt-2">Loading files...</p>
          </div>
        {:else if files.length === 0}
          <div class="p-8 text-center">
            <svg class="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
            </svg>
            <p class="text-gray-500 mt-2">No files yet. Upload your first file!</p>
          </div>
        {:else}
          <div class="overflow-x-auto">
            <table class="min-w-full divide-y divide-gray-200">
              <thead class="bg-gray-50">
                <tr>
                  <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                  <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Size</th>
                  <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Modified</th>
                  <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody class="bg-white divide-y divide-gray-200">
                {#each files as file}
                  <tr class="hover:bg-gray-50">
                    <td class="px-6 py-4 whitespace-nowrap">
                      <div class="flex items-center">
                        <svg class="flex-shrink-0 h-5 w-5 text-gray-400 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                        </svg>
                        <span class="text-sm font-medium text-gray-900">{file.originalName}</span>
                      </div>
                    </td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatFileSize(file.size)}
                    </td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(file.uploadedAt)}
                    </td>
                    <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div class="flex space-x-2">
                        <button 
                          class="text-base-600 hover:text-base-900"
                          on:click={() => downloadFile(file)}
                        >
                          Download
                        </button>
                        <button 
                          class="text-red-600 hover:text-red-900"
                          on:click={() => deleteFile(file)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .btn-primary {
    @apply bg-base-600 hover:bg-base-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors duration-200;
  }
  
  .btn-secondary {
    @apply bg-gray-200 hover:bg-gray-300 text-gray-800 font-semibold py-2 px-4 rounded-lg transition-colors duration-200;
  }
</style>