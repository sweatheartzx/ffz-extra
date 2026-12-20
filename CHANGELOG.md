# Changelog

## 0.4.0

- Add player lighting with scaling, edge stretching and reflection modes. Keep the bars lit on pause without continuous sampling.
- Group viewer statistics and lighting separately in FFZ. All controls remain editable.
- Cache one broadcast per channel. Restore it when you return, replace it on a new stream and remove it on confirmed offline status. The upgrade discards older broadcasts.
- Compress gaps longer than 90 seconds and show their duration on hover. Add CSV export and confirmed cache clearing.
- Reduce routine page checks, recover from counter remounts and show a status message during extended outages.
- Add an isolated preview build, pin CI actions and configure weekly dependency checks.

## 0.3.3

- Use a general FFZ Extra description in FrankerFaceZ and Tampermonkey.

## 0.3.2

- Publish the first consolidated FFZ Extra build with a live chat count, local history and compatibility with earlier preferences.
