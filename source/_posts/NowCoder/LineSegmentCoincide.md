---
title: "NowCoder - 線段重合"
mathjax: true
description: "依線段左端排序，最小堆保存仍重疊的右端。先移除已結束或僅接觸端點的線段，再加入目前線段並更新最多重疊數。"
tags:
  - Competitive Programming
  - NowCoder
  - Heap
categories:
  - 解題紀錄
  - NowCoder
date: 2026-01-08 20:22:09
---

[查看原題](https://www.nowcoder.com/practice/1ae8d0b6bb4e4bcdbf64ec491f63fc37)

<!-- more -->

<!-- cp:auto -->
## 解題思路

依線段左端排序，最小堆保存仍重疊的右端。先移除已結束或僅接觸端點的線段，再加入目前線段並更新最多重疊數。

| 時間複雜度 | 空間複雜度 |
| --- | --- |
| O(n·logn) | O(n) |

## 同步解法

```cpp
#include <bits/stdc++.h>
#pragma GCC optimize("O3,unroll-loops")
#pragma GCC target("avx2,bmi,bmi2,lzcnt,popcnt")
#define pb(x) push_back(x)
#define eb(x) emplace_back(x)
#define pb(x, y) push_back(x, y)
#define eb(x, y) emplace_back(x, y)
#define mp(x, y) make_pair(x, y)

using namespace std;
using ll = long long;
using pii = pair<int, int>;

int n; // n <= 10^4
vector<pii> line; // start, end <= 10^5
priority_queue<int, vector<int>, greater<int>> heap; // 要用小根堆

int main() {
    ios_base::sync_with_stdio(false); cin.tie(NULL);
    while(cin >> n){
        // 開始前要先確保清空
        line.clear();
        while(!heap.empty()) heap.pop();

        int x, y;
        for(int i=0; i<n; ++i){
            cin >> x >> y;
            line.eb(x, y);
        }
        sort(line.begin(), line.end(), [](auto&a, auto&b){return a.first < b.first;}); // 應為 a.first < b.first, 不能用 <=

        size_t ans = 0;
        for(int i=0; i<n; ++i){
            while(heap.size() > 0 && heap.top() <= line[i].first) heap.pop();
            heap.push(line[i].second);
            ans = max(ans, heap.size());
        }

        cout << ans << '\n';
    }
    return 0;
}
```

## 原文程式碼
<!-- /cp:auto -->

```cpp=
#include <bits/stdc++.h>
#define pb push_back
#define eb emplace_back
#define mp make_pair

using namespace std;
using ll = long long;
using pii = pair<int, int>;

int n; // n <= 10^4
vector<pii> line; // start, end <= 10^5
priority_queue<int, vector<int>, greater<int>> heap; // 要用小根堆

int main() {
    ios_base::sync_with_stdio(false); cin.tie(NULL);
    while(cin >> n){
        // 開始前要先確保清空
        line.clear();
        while(!heap.empty()) heap.pop();

        int x, y;
        for(int i=0; i<n; ++i){
            cin >> x >> y;
            line.eb(x, y);
        }
        sort(line.begin(), line.end(), [](auto&a, auto&b){return a.first < b.first;}); // 應為 a.first < b.first, 不能用 <=

        size_t ans = 0;
        for(int i=0; i<n; ++i){
            while(heap.size() > 0 && heap.top() <= line[i].first) heap.pop();
            heap.push(line[i].second);
            ans = max(ans, heap.size());
        }

        cout << ans << '\n';
    }
    return 0;
}
```