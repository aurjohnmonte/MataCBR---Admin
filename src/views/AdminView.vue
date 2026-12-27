<script setup>
import { ref } from 'vue'
import Navbar from '@/components/admin/Navbar.vue';
import Header from '@/components/admin/Header.vue'

const collapsed = ref(false)
</script>

<template>
  <div class="admin" :class="{ 'admin--collapsed': collapsed }">
    <Navbar :collapsed="collapsed" class="admin__sidebar" />

    <div class="admin__main">
      <Header />

      <main class="admin__content">
        <!-- /admin/dashboard, /admin/users, ... render here -->
        <router-view />
      </main>
    </div>
  </div>
</template>

<style scoped>
.admin {
  --sidebar-w: 248px;
  display: grid;
  grid-template-columns: var(--sidebar-w) 1fr;
  min-height: 100vh;
  background: #f3f6f7;
  transition: grid-template-columns 0.2s ease;
}

.admin--collapsed {
  --sidebar-w: 80px;
}

.admin__sidebar {
  position: sticky;
  top: 0;
  height: 100vh;
}

.admin__main {
  min-width: 0; /* lets wide charts/tables shrink instead of overflowing */
  display: flex;
  flex-direction: column;
}

.admin__content {
  flex: 1;
  padding: 32px 34px;
}

@media (max-width: 900px) {
  .admin {
    --sidebar-w: 80px;
  }
  .admin__content {
    padding: 20px 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .admin {
    transition: none;
  }
}
</style>