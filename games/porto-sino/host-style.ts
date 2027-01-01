/* Keyframes of the TV. */
export const HOST_CSS = `
@keyframes cv-coin {
  0% { opacity: 0; transform: translateY(0.6em); }
  15%, 70% { opacity: 1; }
  100% { opacity: 0; transform: translateY(-1.8em); }
}
@keyframes cv-lost {
  0% { opacity: 0; transform: rotateY(90deg) scale(1.9); }
  60% { opacity: 1; transform: rotateY(0) scale(1.25); }
  100% { opacity: 1; transform: none; }
}
@keyframes cv-suspense {
  0%, 100% { transform: rotate(0) scale(1); }
  20% { transform: rotate(-3deg) scale(1.03); }
  40% { transform: rotate(3deg) scale(1.05); }
  60% { transform: rotate(-2deg) scale(1.03); }
  80% { transform: rotate(2deg) scale(1.01); }
}
@keyframes cv-stamp {
  from { opacity: 0; transform: rotate(-12deg) scale(2.6); }
  to { opacity: 1; transform: rotate(-12deg) scale(1); }
}
@keyframes cv-march { to { stroke-dashoffset: -2.4; } }
@keyframes cv-bell {
  0%, 100% { transform: rotate(0); }
  20%, 60% { transform: rotate(-10deg); }
  40%, 80% { transform: rotate(10deg); }
}
.cv-bell { transform-origin: 50% 0; animation: cv-bell 0.9s ease-in-out; }
.cv-coin { animation: cv-coin 1.8s ease-out both; }
.cv-lost { animation: cv-lost 0.8s ease-out both; }
.cv-suspense { animation: cv-suspense 0.7s ease-in-out infinite; }
.cv-stamp { animation: cv-stamp 0.4s cubic-bezier(0.2, 1.3, 0.4, 1) 0.35s both; }
.cv-march { animation: cv-march 0.6s linear infinite; }
@media (prefers-reduced-motion: reduce) {
  .cv-lost, .cv-suspense, .cv-stamp, .cv-bell, .cv-march { animation: none; }
}
`;
