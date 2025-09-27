<script lang="ts">
  import { createEventDispatcher } from 'svelte';
  import type { UserProfile } from '$lib/auth/types';
  import { AuthType } from '$lib/constants';
  
  export let user: UserProfile | null = null;
  export let isAuthenticated: boolean = false;
  
  const dispatch = createEventDispatcher();
  
  let showUserMenu = false;
  
  function handleLogin() {
    dispatch('login');
  }
  
  function handleLogout() {
    dispatch('logout');
    showUserMenu = false;
  }
  
  function toggleUserMenu() {
    showUserMenu = !showUserMenu;
  }
  
  function closeUserMenu() {
    showUserMenu = false;
  }
  
  // Get auth type display name
  function getAuthTypeDisplay(authType: AuthType): string {
    switch (authType) {
      case AuthType.WEB3:
        return 'Web3 Wallet';
      case AuthType.EMAIL_OTP:
        return 'Email';
      case AuthType.GOOGLE_OAUTH:
        return 'Google';
      default:
        return 'Unknown';
    }
  }
  
  // Get user avatar or initials
  function getUserAvatar(user: UserProfile): string {
    return user.displayName.charAt(0).toUpperCase();
  }
</script>

<svelte:window on:click={closeUserMenu} />

<header class="bg-white border-b border-gray-200 h-16 flex items-center justify-between px-6 sticky top-0 z-40">
  <!-- Logo and Brand -->
  <div class="flex items-center space-x-4">
    <a href="/" class="flex items-center space-x-2 text-xl font-bold text-gray-900 hover:text-blue-600 transition-colors">
      <!-- Mostlyflys Logo -->
      <div class="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
        <svg class="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
          <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20Z" />
        </svg>
      </div>
      <span>Mostlyflys</span>
    </a>
    
    {#if isAuthenticated}
      <div class="hidden md:block text-sm text-gray-500">
        Decentralized Cloud Storage
      </div>
    {/if}
  </div>
  
  <!-- Navigation and User Menu -->
  <div class="flex items-center space-x-4">
    {#if isAuthenticated && user}
      <!-- Storage Usage Indicator -->
      <div class="hidden md:flex items-center space-x-2 text-sm text-gray-600">
        <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4M12,6A6,6 0 0,0 6,12A6,6 0 0,0 12,18A6,6 0 0,0 18,12A6,6 0 0,0 12,6Z" />
        </svg>
        <span>5GB Free</span>
      </div>
      
      <!-- User Profile Menu -->
      <div class="relative">
        <button 
          on:click|stopPropagation={toggleUserMenu}
          class="flex items-center space-x-3 hover:bg-gray-50 rounded-lg px-3 py-2 transition-colors"
        >
          <!-- User Avatar -->
          <div class="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center text-white font-medium text-sm">
            {getUserAvatar(user)}
          </div>
          
          <!-- User Info -->
          <div class="hidden md:block text-left">
            <div class="text-sm font-medium text-gray-900">{user.displayName}</div>
            <div class="text-xs text-gray-500">{getAuthTypeDisplay(user.authType)}</div>
          </div>
          
          <!-- Dropdown Arrow -->
          <svg class="w-4 h-4 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
            <path d="M7,10L12,15L17,10H7Z" />
          </svg>
        </button>
        
        <!-- Dropdown Menu -->
        {#if showUserMenu}
          <div class="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50 animate-fade-in">
            <!-- User Info -->
            <div class="px-4 py-3 border-b border-gray-100">
              <div class="font-medium text-gray-900">{user.displayName}</div>
              <div class="text-sm text-gray-500">
                {#if user.walletAddress}
                  {user.walletAddress.slice(0, 6)}...{user.walletAddress.slice(-4)}
                {:else if user.email}
                  {user.email}
                {:else if user.googleId}
                  Google Account
                {/if}
              </div>
            </div>
            
            <!-- Menu Items -->
            <a href="/dashboard" class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <div class="flex items-center space-x-2">
                <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M13,3V9H21V3M13,21H21V11H13M3,21H11V15H3M3,13H11V3H3V13Z" />
                </svg>
                <span>Dashboard</span>
              </div>
            </a>
            
            <a href="/files" class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <div class="flex items-center space-x-2">
                <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M13,9H18.5L13,3.5V9M6,2H14L20,8V20A2,2 0 0,1 18,22H6C4.89,22 4,21.1 4,20V4C4,2.89 4.89,2 6,2M15,18V16H6V18H15M18,14V12H6V14H18Z" />
                </svg>
                <span>My Files</span>
              </div>
            </a>
            
            <a href="/shared" class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <div class="flex items-center space-x-2">
                <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M18,16.08C17.24,16.08 16.56,16.38 16.04,16.85L8.91,12.7C8.96,12.47 9,12.24 9,12C9,11.76 8.96,11.53 8.91,11.3L15.96,7.19C16.5,7.69 17.21,8 18,8A3,3 0 0,0 21,5A3,3 0 0,0 18,2A3,3 0 0,0 15,5C15,5.24 15.04,5.47 15.09,5.7L8.04,9.81C7.5,9.31 6.79,9 6,9A3,3 0 0,0 3,12A3,3 0 0,0 6,15C6.79,15 7.5,14.69 8.04,14.19L15.16,18.34C15.11,18.55 15.08,18.77 15.08,19C15.08,20.61 16.39,21.91 18,21.91C19.61,21.91 20.92,20.61 20.92,19A2.92,2.92 0 0,0 18,16.08Z" />
                </svg>
                <span>Shared</span>
              </div>
            </a>
            
            <a href="/settings" class="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <div class="flex items-center space-x-2">
                <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.22,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.22,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.68 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z" />
                </svg>
                <span>Settings</span>
              </div>
            </a>
            
            <div class="border-t border-gray-100 mt-2 pt-2">
              <button 
                on:click={handleLogout}
                class="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                <div class="flex items-center space-x-2">
                  <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M16,17V14H9V10H16V7L21,12L16,17M14,2A2,2 0 0,1 16,4V6H14V4H5V20H14V18H16V20A2,2 0 0,1 14,22H5A2,2 0 0,1 3,20V4A2,2 0 0,1 5,2H14Z" />
                  </svg>
                  <span>Sign Out</span>
                </div>
              </button>
            </div>
          </div>
        {/if}
      </div>
    {:else}
      <!-- Login Button -->
      <button 
        on:click={handleLogin}
        class="btn-primary"
      >
        Sign In
      </button>
    {/if}
  </div>
</header>

<style>
  /* Ensure dropdown menu appears above other content */
  .z-50 {
    z-index: 50;
  }
</style>