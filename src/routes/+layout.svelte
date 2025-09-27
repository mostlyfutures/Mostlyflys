<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { authStore } from '$lib/stores/auth';
  import Header from '$lib/components/Header.svelte';
  import Sidebar from '$lib/components/Sidebar.svelte';
  import AuthModal from '$lib/components/AuthModal.svelte';
  import { GoogleAuthService } from '$lib/auth/googleAuth';
  
  let showAuthModal = false;
  let googleAuth: GoogleAuthService;
  
  // Subscribe to auth state
  $: isAuthenticated = $authStore.isAuthenticated;
  $: user = $authStore.user;
  $: loading = $authStore.loading;
  
  // Public routes that don't require authentication
  const publicRoutes = ['/auth', '/landing', '/'];
  
  onMount(async () => {
    // Initialize Google Auth
    googleAuth = new GoogleAuthService();
    if (googleAuth.isConfigured()) {
      try {
        await googleAuth.initializeGoogleSignIn();
      } catch (error) {
        console.warn('Google Auth initialization failed:', error);
      }
    }
    
    // Check authentication status on app load
    authStore.checkAuthStatus();
    
    // Set up route protection
    const unsubscribe = page.subscribe(($page) => {
      const currentPath = $page.url.pathname;
      const isPublicRoute = publicRoutes.some(route => currentPath.startsWith(route));
      
      // Redirect to auth if not authenticated and trying to access protected route
      if (!isAuthenticated && !isPublicRoute && !loading) {
        showAuthModal = true;
      }
    });
    
    return unsubscribe;
  });
  
  function handleAuthSuccess() {
    showAuthModal = false;
    // Redirect to dashboard after successful auth
    goto('/dashboard');
  }
  
  function handleAuthCancel() {
    showAuthModal = false;
    // Redirect to landing page if user cancels auth
    if (!isAuthenticated) {
      goto('/');
    }
  }
</script>

<svelte:head>
  <title>Mostlyflys - Decentralized Cloud Storage</title>
  <meta name="description" content="Secure, decentralized file storage powered by Storj network and Base blockchain" />
</svelte:head>

{#if loading}
  <!-- Loading screen while checking authentication -->
  <div class="min-h-screen flex items-center justify-center bg-gray-50">
    <div class="text-center">
      <div class="spinner mx-auto mb-4"></div>
      <p class="text-gray-600">Loading Mostlyflys...</p>
    </div>
  </div>
{:else}
  <div class="min-h-screen bg-gray-50">
    <!-- Header -->
    <Header 
      {user} 
      {isAuthenticated}
      on:login={() => showAuthModal = true}
      on:logout={() => authStore.logout()}
    />
    
    {#if isAuthenticated}
      <!-- Authenticated layout with sidebar -->
      <div class="flex h-[calc(100vh-64px)]">
        <!-- Sidebar -->
        <div class="w-64 flex-shrink-0">
          <Sidebar {user} currentPath={$page.url.pathname} />
        </div>
        
        <!-- Main content area -->
        <div class="flex-1 overflow-auto">
          <main class="p-6">
            <slot />
          </main>
        </div>
      </div>
    {:else}
      <!-- Public layout without sidebar -->
      <main class="min-h-[calc(100vh-64px)]">
        <slot />
      </main>
    {/if}
    
    <!-- Authentication Modal -->
    {#if showAuthModal}
      <AuthModal 
        on:success={handleAuthSuccess}
        on:cancel={handleAuthCancel}
      />
    {/if}
  </div>
{/if}

<style>
  :global(html) {
    scroll-behavior: smooth;
  }
  
  :global(body) {
    margin: 0;
    padding: 0;
  }
</style>