<script>
import {
  Download,
  Users,
  LineChart,
  Clock,
  Image as PhotoIcon,
  MapPin,
  CheckCircle2,
  Eye,
  Flag,
  ArrowRight,
} from 'lucide-vue-next'

import { useUserStore } from '@/stores/user'

import { AppConfig } from '@/config/app'

/* Fixed data shown on the page. If VITE_API_URL is set in .env, mounted()
   asks `${VITE_API_URL}/admin/dashboard?range=7d` and merges the response
   over this data (anything the API leaves out keeps its fixed value). */
const fallback = {
  stats: [
    { key: 'total', label: 'Total registered users', value: 0, note: '+0.0%', noteText: 'vs last month', tone: 'blue' },
    { key: 'active', label: 'Active users', value: 0, note: '+0.0%', noteText: 'vs last month', tone: 'green' },
    { key: 'pending', label: 'Pending users', value: 0, note: '0', noteText: 'new this week', tone: 'amber' },
    { key: 'photos', label: 'Shared photos', value: 0, note: '+0.0%', noteText: 'vs last month', tone: 'purple' },
  ],

  activity: {
    '7d': {
      subtitle: 'Shared photos over the last 7 days',
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      values: [190, 310, 385, 470, 545, 640, 725],
    }
  },

  categories: [
    { name: 'Road & Traffic', confirms: 0 },
  ],

  // `image` is optional. Leave '' to show a gradient placeholder.
  topPhotos: {
    featured: {
      id: 0,
      title: '',
      category: '',
      location: '',
      time: '',
      confirms: 0,
      views: '',
      image: '',
      tone: '',
    },
    list: [
      { id: 0, title: '', category: '', time: '', confirms: 0, image: '', tone: '' },
    ],
  },

  attention: {
    open: 0,
    post: {
      id: 0,
      title: '',
      reports: 0,
      reason: '',
      image: '',
      tone: '',
    },
    breakdown: [
      { label: '', value: 0 },
    ],
  },

  recent: [
    { id: 1, initials: 'MT', name: 'Maya Thompson', action: 'shared a photo', detail: 'Reported flooding on SE Division Street', time: '4 min ago' },
  ],
}

// Kept outside data() so Vue doesn't turn the icon components reactive
const statIcons = { total: Users, active: LineChart, pending: Clock, photos: PhotoIcon }

const isPlain = (v) => v && typeof v === 'object' && !Array.isArray(v)

export default {
  name: 'DashboardView',

  components: { Download, MapPin, CheckCircle2, Eye, Flag, ArrowRight },

  data() {
    return {
      dashboard: structuredClone(fallback),
      store: useUserStore(),
      range: '7d',
      loading: false,

      // chart size (SVG units)
      W: 1000,
      H: 270,
      PAD: { l: 46, r: 14, t: 12, b: 30 },
    }
  },

  computed: {

    // Adjust to match your store (e.g. this.userStore.user.first_name)
    storeName() {
      const s = this.store.returnUser;
      return s?.firstname;
    },

    greeting() {
      const h = new Date().getHours()
      const part = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'
      const name = this.storeName || this.dashboard.user?.firstName
      return name ? `Good ${part}, ${name}` : `Good ${part}`
    },

    year() {
      return new Date().getFullYear()
    },

    /* ----- chart ----- */
    series() {
      return this.dashboard.activity[this.range] ?? this.dashboard.activity['7d']
    },

    yMax() {
      return Math.max(800, Math.ceil(Math.max(...this.series.values) / 200) * 200)
    },

    yTicks() {
      const step = this.yMax / 4
      return [0, 1, 2, 3, 4].map((i) => i * step)
    },

    points() {
      const n = this.series.values.length
      const span = this.W - this.PAD.l - this.PAD.r
      return this.series.values.map((v, i) => ({
        x: this.PAD.l + (n === 1 ? span / 2 : (i * span) / (n - 1)),
        y: this.yPos(v),
        v,
        label: this.series.labels[i],
      }))
    },

    // Smooth curve (Catmull-Rom -> cubic bezier)
    linePath() {
      const p = this.points
      if (!p.length) return ''
      let d = `M ${p[0].x} ${p[0].y}`
      for (let i = 0; i < p.length - 1; i++) {
        const p0 = p[i - 1] ?? p[i]
        const p1 = p[i]
        const p2 = p[i + 1]
        const p3 = p[i + 2] ?? p2
        const c1x = p1.x + (p2.x - p0.x) / 6
        const c1y = p1.y + (p2.y - p0.y) / 6
        const c2x = p2.x - (p3.x - p1.x) / 6
        const c2y = p2.y - (p3.y - p1.y) / 6
        d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`
      }
      return d
    },

    areaPath() {
      const p = this.points
      if (!p.length) return ''
      const base = this.yPos(0)
      return `${this.linePath} L ${p[p.length - 1].x} ${base} L ${p[0].x} ${base} Z`
    },

    /* ----- categories ----- */
    maxConfirms() {
      return Math.max(...this.dashboard.categories.map((c) => c.confirms)) * 1.08
    },
  },

  watch: {
    range() {
      this.loadDashboard()
    },
  },

  mounted() {
    this.loadDashboard()
  },

  beforeUnmount() {
    this.controller?.abort()
  },

  methods: {
    fmt(n) {
      return Number(n).toLocaleString('en-US')
    },

    statIcon(key) {
      return statIcons[key] ?? Users
    },

    yPos(v) {
      const { t, b } = this.PAD
      return t + (1 - v / this.yMax) * (this.H - t - b)
    },

    // Deep merge: objects merge key by key, arrays/values are replaced,
    // null or missing keys keep the fixed data.
    merge(base, extra) {
      if (!isPlain(base) || !isPlain(extra)) return extra ?? base
      const out = { ...base }
      for (const key of Object.keys(extra)) {
        if (extra[key] != null) out[key] = this.merge(base[key], extra[key])
      }
      return out
    },

    // async loadDashboard() {
    //   const apiUrl = AppConfig.appUrl;
    //   if (!apiUrl) return // no API configured -> keep fixed data

    //   this.controller?.abort() // ignore an older request if the range changed
    //   this.controller = new AbortController()
    //   this.loading = true
    //   try {
    //     const res = await fetch(`${apiUrl}/admin/fetch-dashboard-data`, {
    //       signal: this.controller.signal,
    //     })
    //     if (!res.ok) throw new Error(`HTTP ${res.status}`)
    //     this.dashboard = this.merge(structuredClone(fallback), await res.json())
    //     this.loading = false
    //   } catch (err) {
    //     if (err.name === 'AbortError') return
    //     console.warn('Dashboard API unavailable, using fixed data.', err)
    //     this.loading = false
    //   }
    // },
    async loadDashboard() {
      const apiUrl = AppConfig.appUrl;
      if (!apiUrl) return // no API configured -> keep fixed data

      this.loading = true
      try {
        const res = await fetch(`${apiUrl}/api/admin/fetch-dashboard-data`, {
          method: "Get",
          credentials: "include",
          headers: {
            'Content-type': 'application/json'
          }
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`)

        this.dashboard = structuredClone(fallback);
                console.log("dashboard: ", this.dashboard);

        const data = await res.json();
                console.log("Data: ", data);


        const resData = data["data"];
        this.processStats(resData);
        this.processCategories(resData);
        this.processMostEngagedPhotos(resData);
        this.processMostReports(resData);
        this.processRecentLogs(resData);


        this.loading = false
      } catch (err) {
        if (err.name === 'AbortError') return
        console.warn('Dashboard API unavailable, using fixed data.', err)
        this.loading = false
      }
    },

    processCategories(data) {

      this.dashboard['categories'] = [];
      for(let d of data['popularCategories']) {
        const el = {
          name: d['tagname'],
          confirms: d['numOfConfirmed']
        };
        this.dashboard['categories'].push(el);
      }
    },

    processMostEngagedPhotos(data) {

      this.dashboard['topPhotos']['featured'] = {};

      let arrLen = data['mostEngagedPhotos']?.length;

      if(arrLen === 0) return;

      const featured = {
        id: data['mostEngagedPhotos'][0]['id'],
        title: data['mostEngagedPhotos'][0]['description'],
        category: data['mostEngagedPhotos'][0]['tagname'],
        location: '',
        time: '2h ago',
        confirms: data['mostEngagedPhotos'][0]['numConfirms'],
        views: data['mostEngagedPhotos'][0]['numViews'],
        image: data['mostEngagedPhotos'][0]['photoPath'],
        tone: 'water'
      };

      this.dashboard['topPhotos']['featured'] = featured;

      this.dashboard['topPhotos']['list'] = [];
      if(arrLen < 1) return;

      for(let i = 1; i < arrLen; i++) {
        const el = {
          id: data['mostEngagedPhotos'][i]['id'],
          title: data['mostEngagedPhotos'][i]['description'],
          category: data['mostEngagedPhotos'][i]['tagname'],
          location: '',
          time: '2h ago',
          confirms: data['mostEngagedPhotos'][i]['numConfirms'],
          views: data['mostEngagedPhotos'][i]['numViews'],
          image: data['mostEngagedPhotos'][i]['photoPath'],
          tone: 'water'
        }
        this.dashboard['topPhotos']['list'].push(el);
      }
    },

    processMostReports(data) {
        // attention: {
        //   open: 8,
        //   post: {
        //     id: 1,
        //     title: 'Flash flooding on Division Street',
        //     reports: 14,
        //     reason: 'Misleading information',
        //     image: '',
        //     tone: 'water',
        //   },
        //   breakdown: [
        //     { label: 'Potential spam', value: 9 },
        //     { label: 'Inappropriate content', value: 6 },
        //     { label: 'Privacy concerns', value: 4 },
        //   ],
        // },
        this.dashboard['attention'] = null;

        if(data['mostReportPhoto'] == null) {
          return;
        }

        const el = {
          open: 8,
          post: {
            id: data['mostReportPhoto']['id'],
            title: data['mostReportPhoto']['description'],
            reports: data['mostReportPhoto']['numReports'],
            reason: data['mostReportPhoto']['listsCategories'][0]['category'],
            image: data['mostReportPhoto']['photoPath'],
            tone: 'water'
          },
          breakdown: this.returnBreakdownList(data['mostReportPhoto']['listsCategories'])
        }

        this.dashboard['attention'] = el;
    },

    returnBreakdownList(data) {
      let arr = [];
      for(let d of data) {
        const el = {
          label: d['category'],
          value: d['numReports']
        };
        arr.push(el);
      }

      return arr;
    },

    processRecentLogs(data) {
  //       recent: [
  //   { id: 1, initials: 'MT', name: 'Maya Thompson', action: 'shared a photo', detail: 'Reported flooding on SE Division Street', time: '4 min ago' },
  //   { id: 2, initials: 'LC', name: 'Liam Chen', action: 'confirmed a report', detail: 'Road obstruction near Pine Street', time: '18 min ago' },
  //   { id: 3, initials: 'SM', name: 'Sofia Martinez', action: 'created an account', detail: 'New account awaiting approval', time: '34 min ago' },
  //   { id: 4, initials: 'NW', name: 'Noah Williams', action: 'post was reported', detail: 'Inappropriate content reported by 4 users', time: '1 hr ago' },
  // ],
        this.dashboard['recent'] = [];

        for(let d of data['recentLogs']) {
          const el = {
            initials: d['userFullName'].slice(0, 2).toUpperCase(),
            name: d['userFullName'],
            action: d['action'],
            detail: d['message'],
            time: '2 hr ago'
          };
          this.dashboard['recent'].push(el);
        }
    },

    processStats(data) {
      // fallback = {
      //stats
      for(let d of this.dashboard['stats']) {
        switch(d['key']) {

          case "total":
            d.value = data['totalUsers'];
            break;
          case "active":
            d.value = data['usersStatus'].find(d => d.status === "ready") != null ? data['usersStatus'].find(d => d.status === "ready")["count"] : 0;
            break;
          case "pending":
            d.value = data['usersStatus'].find(d => d.status === "pending") != null ? data['usersStatus'].find(d => d.status === "pending")["count"] : 0;
            break;
          case "photos":
            d.value = data["totalSharedPhoto"];
            break;
        }
      }

      console.log("New dashboard data: ", this.dashboard);
    },

    exportReport() {
      const blob = new Blob([JSON.stringify(this.dashboard, null, 2)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'geoshare-dashboard-report.json'
      a.click()
      URL.revokeObjectURL(a.href)
    },
  },
}
</script>

<template>
  <div class="dash" :aria-busy="loading">
    <!-- Greeting -->
    <section class="dash__hero">
      <div>
        <h1>{{ greeting }}</h1>
        <p>Here’s what’s happening across your community today.</p>
      </div>
      <button type="button" class="btn btn--outline" @click="exportReport" v-if="false">
        <Download :size="16" />
        Export report
      </button>
    </section>

    <!-- Stat cards -->
    <section class="stats">
      <article v-for="s in dashboard.stats" :key="s.key" class="card stat">
        <div class="stat__top">
          <span class="stat__label">{{ s.label }}</span>
          <span class="stat__icon" :class="`tone-${s.tone}`">
            <component :is="statIcon(s.key)" :size="18" />
          </span>
        </div>
        <strong class="stat__value">{{ fmt(s.value) }}</strong>
        <p class="stat__note">
          <b :class="s.key === 'pending' ? 'is-amber' : 'is-green'">{{ s.note }}</b>
          {{ s.noteText }}
        </p>
      </article>
    </section>

    <!-- Chart + categories -->
    <section class="row row--chart">
      <article class="card">
        <header class="card__head">
          <div>
            <h2>Photo activity</h2>
            <p class="muted">{{ series.subtitle }}</p>
          </div>
          <select v-model="range" class="select" aria-label="Time range">
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
        </header>

        <svg class="chart" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="series.subtitle">
          <defs>
            <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#0f9b7f" stop-opacity="0.22" />
              <stop offset="100%" stop-color="#0f9b7f" stop-opacity="0" />
            </linearGradient>
          </defs>

          <!-- grid + y labels -->
          <g v-for="t in yTicks" :key="t">
            <line :x1="PAD.l" :x2="W - PAD.r" :y1="yPos(t)" :y2="yPos(t)" class="chart__grid" />
            <text :x="PAD.l - 14" :y="yPos(t) + 3" text-anchor="end" class="chart__tick">{{ t }}</text>
          </g>

          <path :d="areaPath" fill="url(#areaFill)" />
          <path :d="linePath" class="chart__line" />

          <g v-for="p in points" :key="p.label">
            <circle :cx="p.x" :cy="p.y" r="5" class="chart__dot">
              <title>{{ p.label }}: {{ fmt(p.v) }} photos</title>
            </circle>
            <text :x="p.x" :y="H - 8" text-anchor="middle" class="chart__tick">{{ p.label }}</text>
          </g>
        </svg>
      </article>

      <article class="card">
        <header class="card__head">
          <div>
            <h2>Popular categories</h2>
            <p class="muted">Ranked by community confirms</p>
          </div>
        </header>

        <ol class="cats">
          <li v-for="(c, i) in dashboard.categories" :key="c.name" class="cat">
            <span class="cat__rank">{{ i + 1 }}</span>
            <div class="cat__body">
              <div class="cat__row">
                <strong>{{ c.name }}</strong>
                <span class="muted">{{ fmt(c.confirms) }} confirms</span>
              </div>
              <div class="bar"><span :style="{ width: (c.confirms / maxConfirms) * 100 + '%' }"></span></div>
            </div>
          </li>
        </ol>
      </article>
    </section>

    <!-- Engaged + needs attention -->
    <section class="row row--split">
      <article class="card">
        <header class="card__head">
          <div>
            <h2>Most engaged photos</h2>
            <p class="muted">Top content ranked by confirms, then views</p>
          </div>
          <router-link to="/admin/shared-photos" class="link">
            View all <ArrowRight :size="14" />
          </router-link>
        </header>

        <div class="featured">
          <div class="thumb thumb--lg" :class="`tone-${dashboard.topPhotos.featured.tone}`">
            <img v-if="dashboard.topPhotos.featured.image" :src="'https://dtuvnqkjrrpqchzltoip.supabase.co/storage/v1/object/public/matacbr-captures/' + dashboard.topPhotos.featured.image" :alt="dashboard.topPhotos.featured.title" />
          </div>
          <div class="featured__body">
            <span class="tag">{{ dashboard.topPhotos.featured.category }}</span>
            <h3>{{ dashboard.topPhotos.featured.title }}</h3>
            <p class="meta">
              <MapPin :size="13" />
              {{ dashboard.topPhotos.featured.location }} · {{ dashboard.topPhotos.featured.time }}
            </p>
            <p class="meta meta--stats">
              <span class="is-green"><CheckCircle2 :size="15" /> <b>{{ dashboard.topPhotos.featured.confirms }}</b> confirms</span>
              <span><Eye :size="15" /> {{ dashboard.topPhotos.featured.views }} views</span>
            </p>
          </div>
        </div>

        <ul class="photo-list">
          <li v-for="p in dashboard.topPhotos.list" :key="p.id">
            <div class="thumb thumb--sm" :class="`tone-${p.tone}`">
              <img v-if="p.image" :src="'https://dtuvnqkjrrpqchzltoip.supabase.co/storage/v1/object/public/matacbr-captures/' + p.image" :alt="p.title" />
            </div>
            <div class="photo-list__text">
              <strong>{{ p.title }}</strong>
              <small>{{ p.category }} · {{ p.time }}</small>
            </div>
            <span class="photo-list__count is-green"><CheckCircle2 :size="15" /> {{ p.confirms }}</span>
          </li>
        </ul>
      </article>

      <article class="card">
        <header class="card__head">
          <div>
            <h2>Needs attention</h2>
            <p class="muted">Frequently reported content</p>
          </div>
          <span class="pill">{{ dashboard.attention.open }} open</span>
        </header>

        <div class="report-img thumb" :class="`tone-${dashboard.attention.post.tone}`">
          <img v-if="dashboard.attention.post.image" :src="'https://dtuvnqkjrrpqchzltoip.supabase.co/storage/v1/object/public/matacbr-captures/' + dashboard.attention.post.image" :alt="dashboard.attention.post.title" />
          <span class="report-img__badge"><Flag :size="12" /> {{ dashboard.attention.post.reports }} reports</span>
        </div>

        <h3 class="report-title">{{ dashboard.attention.post.title }}</h3>
        <p class="muted report-reason">
          Most common reason: <b>{{ dashboard.attention.post.reason }}</b>
        </p>

        <router-link to="/admin/shared-photos" class="btn btn--danger-outline">
          Review reported post <ArrowRight :size="14" />
        </router-link>

        <dl class="breakdown">
          <div v-for="b in dashboard.attention.breakdown" :key="b.label">
            <dt>{{ b.value }}</dt>
            <dd>{{ b.label }}</dd>
          </div>
        </dl>
      </article>
    </section>

    <!-- Recent activity -->
    <section class="card">
      <header class="card__head">
        <div>
          <h2>Recent activity</h2>
          <p class="muted">Latest actions across the platform</p>
        </div>
        <router-link to="/admin/activity-logs" class="link">
          View all activity <ArrowRight :size="14" />
        </router-link>
      </header>

      <ul class="feed">
        <li v-for="a in dashboard.recent" :key="a.id">
          <span class="feed__avatar">{{ a.initials }}</span>
          <div class="feed__text">
            <p>
              <strong>{{ a.name }}</strong> <span class="muted">{{ a.action }}</span>
            </p>
            <small class="muted">{{ a.detail }}</small>
          </div>
          <time class="muted">{{ a.time }}</time>
        </li>
      </ul>
    </section>

    <!-- Footer -->
    <footer class="foot">
      <span>© {{ year }} GeoShare Admin</span>
      <nav>
        <a href="#">Privacy</a>
        <a href="#">Terms</a>
        <a href="#">Support</a>
      </nav>
    </footer>
  </div>
</template>

<style scoped>
.dash {
  --ink: #0f2a3a;
  --muted: #6b8a99;
  --line: #e3e9ec;
  --teal: #0f8f78;
  --teal-soft: #e0f3ee;
  --danger: #b4443f;
  --danger-soft: #fbe4e2;

  display: flex;
  flex-direction: column;
  gap: 20px;
  color: var(--ink);
}

h1, h2, h3, p, ol, ul, dl, dd { margin: 0; padding: 0; }
ol, ul { list-style: none; }

/* ---------- shared ---------- */
.card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 20px;
  box-shadow: 0 1px 2px rgba(15, 42, 58, 0.04);
}
.card__head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 18px;
}
.card__head h2 { font-size: 17px; font-weight: 500; }
.muted { color: var(--muted); font-size: 12.5px; }
.card__head .muted { margin-top: 4px; }
.is-green { color: var(--teal); }
.is-amber { color: #c07a12; }

.link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--teal);
  text-decoration: none;
  white-space: nowrap;
}
.link:hover { text-decoration: underline; }

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 40px;
  padding: 0 16px;
  border-radius: 10px;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}
.btn--outline { background: #fff; border: 1px solid var(--line); color: var(--ink); }
.btn--outline:hover { background: #f3f6f7; }
.btn--danger-outline { width: 100%; background: #fff; border: 1px solid #e7b9b6; color: var(--danger); }
.btn--danger-outline:hover { background: #fdf3f2; }
.btn:focus-visible, .link:focus-visible, .select:focus-visible { outline: 2px solid var(--teal); outline-offset: 2px; }

.select {
  height: 38px;
  padding: 0 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #fff;
  color: var(--muted);
  font: inherit;
  font-size: 12.5px;
}

/* tones (icons + placeholder thumbnails) */
.tone-blue { background: #e4edf7; color: #3f6fa8; }
.tone-green { background: #dcf3ec; color: #0f8f78; }
.tone-amber { background: #fdefd8; color: #c07a12; }
.tone-purple { background: #ece6f8; color: #7452b8; }
.thumb.tone-water { background: linear-gradient(160deg, #6f8c99, #2f4a52 70%); }
.thumb.tone-moss { background: linear-gradient(160deg, #8d9b87, #7a6f60); }
.thumb.tone-sun { background: linear-gradient(160deg, #6ea083, #d3b76a); }

/* ---------- hero ---------- */
.dash__hero { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.dash__hero h1 { font-size: 26px; font-weight: 500; letter-spacing: -0.01em; }
.dash__hero p { margin-top: 8px; color: var(--muted); font-size: 13.5px; }

/* ---------- stats ---------- */
.stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; }
.stat__top { display: flex; justify-content: space-between; align-items: flex-start; }
.stat__label { font-size: 12.5px; color: var(--muted); }
.stat__icon { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px; }
.stat__value { display: block; margin-top: 6px; font-size: 30px; font-weight: 600; letter-spacing: -0.01em; }
.stat__note { margin-top: 12px; font-size: 11px; color: var(--muted); }
.stat__note b { margin-right: 4px; }

/* ---------- rows ---------- */
.row { display: grid; gap: 20px; }
.row--chart { grid-template-columns: minmax(0, 1fr) 502px; }
.row--split { grid-template-columns: minmax(0, 1fr) 586px; }

/* ---------- chart ---------- */
.chart { display: block; width: 100%; height: auto; }
.chart__grid { stroke: #e8eef0; stroke-width: 1; }
.chart__tick { fill: #9db1bb; font-size: 11px; }
.chart__line { fill: none; stroke: #0f9b7f; stroke-width: 2.5; stroke-linecap: round; }
.chart__dot { fill: #fff; stroke: #0f9b7f; stroke-width: 2.5; }

/* ---------- categories ---------- */
.cats { display: flex; flex-direction: column; gap: 18px; padding-top: 4px; }
.cat { display: flex; gap: 12px; align-items: flex-start; }
.cat__rank { display: grid; place-items: center; width: 22px; height: 22px; margin-top: 4px; border-radius: 6px; background: #eef3f5; color: var(--muted); font-size: 11px; }
.cat__body { flex: 1; min-width: 0; }
.cat__row { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px; }
.cat__row strong { font-size: 12.5px; font-weight: 600; }
.cat__row .muted { font-size: 11px; }
.bar { height: 5px; border-radius: 999px; background: #e9eff1; overflow: hidden; }
.bar span { display: block; height: 100%; border-radius: inherit; background: var(--teal); }

/* ---------- thumbnails ---------- */
.thumb { position: relative; overflow: hidden; flex-shrink: 0; }
.thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.thumb--lg { width: 160px; height: 112px; border-radius: 10px; }
.thumb--sm { width: 42px; height: 36px; border-radius: 8px; }

/* ---------- engaged photos ---------- */
.featured { display: flex; gap: 16px; padding-bottom: 20px; border-bottom: 1px solid var(--line); }
.featured__body { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
.featured__body h3 { font-size: 15px; font-weight: 500; }
.tag { padding: 4px 8px; border-radius: 6px; background: var(--teal-soft); color: var(--teal); font-size: 9.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.meta { display: flex; align-items: center; gap: 6px; font-size: 11.5px; color: var(--muted); }
.meta--stats { gap: 18px; font-size: 12px; }
.meta--stats span { display: inline-flex; align-items: center; gap: 6px; }

.photo-list li { display: flex; align-items: center; gap: 12px; padding: 14px 0; border-bottom: 1px solid var(--line); }
.photo-list li:last-child { border-bottom: 0; padding-bottom: 0; }
.photo-list__text { display: flex; flex-direction: column; gap: 3px; flex: 1; min-width: 0; }
.photo-list__text strong { font-size: 12px; font-weight: 600; }
.photo-list__text small { font-size: 10.5px; color: var(--muted); }
.photo-list__count { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; }

/* ---------- needs attention ---------- */
.pill { padding: 4px 10px; border-radius: 999px; background: var(--danger-soft); color: var(--danger); font-size: 10.5px; font-weight: 600; }
.report-img { width: 100%; height: 118px; border-radius: 10px; }
.report-img__badge { position: absolute; left: 8px; bottom: 8px; display: inline-flex; align-items: center; gap: 6px; padding: 5px 8px; border-radius: 6px; background: #c9443f; color: #fff; font-size: 10.5px; font-weight: 600; }
.report-title { margin-top: 12px; font-size: 14px; font-weight: 500; }
.report-reason { margin: 6px 0 14px; font-size: 11px; }
.report-reason b { color: var(--ink); }
.breakdown { display: flex; justify-content: space-between; margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--line); }
.breakdown dt { font-size: 15px; font-weight: 500; }
.breakdown dd { margin-top: 4px; font-size: 10.5px; color: var(--muted); }
.breakdown > div:nth-child(2) { text-align: center; }
.breakdown > div:last-child { text-align: right; }

/* ---------- recent activity ---------- */
.feed li { display: flex; align-items: center; gap: 12px; padding: 14px 0; border-bottom: 1px solid var(--line); }
.feed li:last-child { border-bottom: 0; padding-bottom: 4px; }
.feed__avatar { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: #e6eef0; color: var(--muted); font-size: 10px; font-weight: 700; flex-shrink: 0; }
.feed__text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.feed__text p { font-size: 11.5px; }
.feed__text strong { font-weight: 600; }
.feed__text small { font-size: 11px; }
.feed time { font-size: 11px; white-space: nowrap; }

/* ---------- footer ---------- */
.foot { display: flex; justify-content: space-between; margin-top: 12px; padding: 22px 0 6px; border-top: 1px solid var(--line); font-size: 11px; color: var(--muted); }
.foot nav { display: flex; gap: 24px; }
.foot a { color: inherit; text-decoration: none; }
.foot a:hover { color: var(--ink); }

/* ---------- responsive ---------- */
@media (max-width: 1280px) {
  .row--chart, .row--split { grid-template-columns: 1fr; }
  .stats { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 640px) {
  .stats { grid-template-columns: 1fr; }
  .featured { flex-direction: column; }
  .thumb--lg { width: 100%; }
  .dash__hero { flex-direction: column; }
}
</style>