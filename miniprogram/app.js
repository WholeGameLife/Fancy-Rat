App({
  globalData: {
    lastHideAt: 0
  },
  onLaunch() {
    const savedHide = wx.getStorageSync('fancy_rat_last_hide_at');
    if (savedHide) {
      this.globalData.lastHideAt = Number(savedHide) || 0;
    }
  },
  onHide() {
    const now = Date.now();
    this.globalData.lastHideAt = now;
    try {
      wx.setStorageSync('fancy_rat_last_hide_at', now);
    } catch (err) {
      // ignore storage quota errors in tourist mode
    }
  }
});
