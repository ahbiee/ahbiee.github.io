---
title: "AtCoder ABC480C - Self-Stopping Shower"
mathjax: true
description: "將結束時刻也加入事件並排序。長度 d 的空檔只計算嚴格落在終點前的重啟次數，即 (d−1) 整除 k，另外處理時間零。"
date: 2026-10-24 02:37:12
tags: ["Competitive Programming","AtCoder","Sorting"]
categories: ["解題紀錄","AtCoder"]
---

[查看原題](https://atcoder.jp/contests/abc480/tasks/abc480_c)

<!-- more -->

<!-- cp:auto -->
## 解題思路

將結束時刻也加入事件並排序。長度 d 的空檔只計算嚴格落在終點前的重啟次數，即 (d−1) 整除 k，另外處理時間零。

| 時間複雜度 | 空間複雜度 |
| --- | --- |
| O(n·logn) | O(n) |

## 程式碼

```cpp
#include <bits/stdc++.h>
using namespace std;
using ll = long long;

int main() {
    int n;
    ll k, ed;
    cin >> n >> k >> ed;
    vector<ll> v(n+1);
    for(int i=0; i<n; ++i){
        cin >> v[i];
    }
    v[n] = ed;
    ll last = 0;
    sort(v.begin(), v.end());

    ll cnt = 0;
    if(v[0] != 0) ++cnt;

    for(int i=0; i<=n; ++i){
        if(v[i] > last){
            cnt += (v[i]-last-1) / k;
            last = v[i];
        }
        if(v[i] == ed) break;
    }
    cout << cnt << '\n';
    return 0;
}
```
<!-- /cp:auto -->
