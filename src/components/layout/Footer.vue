<template>
  <footer class="pie-puerto">© {{ new Date().getFullYear() }} Rey Pez · Allan Reyes</footer>
</template>

<style scoped>
.pie-puerto {
  background: #10162e;
  border-top: 1px solid #35416b;
  padding: 16px 12px max(16px, env(safe-area-inset-bottom));
  text-align: center;
  color: #bdc9e5;
  font: .9rem/1.4 'Share Tech Mono', monospace;
  letter-spacing: .08em;
  text-transform: uppercase;
}
@media print { .pie-puerto { display: none; } }
</style>
