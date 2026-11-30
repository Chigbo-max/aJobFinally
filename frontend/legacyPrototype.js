const toast = document.getElementById('toast');
const showToast = (message) => {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  window.setTimeout(() => toast.classList.remove('show'), 2400);
};

document.querySelectorAll('.filter').forEach((filter) => {
  filter.addEventListener('click', () => {
    document.querySelectorAll('.filter').forEach((item) => item.classList.remove('active'));
    filter.classList.add('active');
    const selected = filter.dataset.filter;
    document.querySelectorAll('.job-card').forEach((job) => {
      job.hidden = selected !== 'all' && !job.dataset.tags.split(' ').includes(selected);
    });
  });
});

document.querySelectorAll('.save-button').forEach((button) => {
  button.addEventListener('click', () => {
    button.classList.toggle('saved');
    button.textContent = button.classList.contains('saved') ? '♥' : '♡';
    showToast(button.classList.contains('saved') ? 'Job saved to your matches' : 'Job removed from saved matches');
  });
});

document.querySelectorAll('.view-button').forEach((button) => button.addEventListener('click', () => showToast('Opening role details...')));
