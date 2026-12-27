import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '@/views/LoginView.vue'
import AdminView from '@/views/AdminView.vue'
import Dashboard from '@/views/admin_views/Dashboard.vue'
import Users from '@/views/admin_views/Users.vue'
import Activitylogs from '@/views/admin_views/Activitylogs.vue'
import SharedPhotos from '@/views/admin_views/SharedPhotos.vue'
import Notifications from '@/views/admin_views/Notifications.vue'


import {useUserStore} from '@/stores/user'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      redirect: '/admin'
    },
    {
      path: '/admin',
      name: 'AdminView',
      component: AdminView,
      redirect: '/admin/dashboard',
      meta: {
        requiresAuth: true
      },
      children: [
        {
          meta: {
            title: "Dashboard"
          },
          path: '/admin/dashboard',
          name: 'Dashboard',
          component: Dashboard
        },
        {
          meta: {
            title: "Users"
          },
          path: '/admin/users',
          name: 'Users',
          component: Users
        },
        {
          meta: {
            title: "Activity Logs"
          },
          path: '/admin/activity-logs',
          name: 'Activitylogs',
          component: Activitylogs
        },
        {
          meta: {
            title: "Shared Photos"
          },
          path: '/admin/shared-photos',
          name: 'SharedPhotos',
          component: SharedPhotos
        },
        {
          meta: {
            title: "Notifications"
          },
          path: '/admin/notifications',
          name: 'Notifications',
          component: Notifications
        }
      ]
    },
    {
      path: '/login',
      name: 'LoginView',
      component: LoginView,
      meta: {
        checkToken: true
      }
    },
  ],
})

router.beforeEach(async (to) => {

  const store = useUserStore();

  if(to.meta.requiresAuth) {

    let isAuth = await store.checkifUserAuthenticated();

    console.log("IsAuth: ", isAuth);

    if(!isAuth) return {name: 'LoginView'};

    return true;
  }

  if(to.meta.checkToken) {
    console.log("neh agi")
    if(await store.checkifUserAuthenticated()) return {name: 'AdminView'}
  }

});

export default router
