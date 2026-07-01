---
title: 첫 번째 글, 블로그를 시작하며
date: 2026-06-15
tags: 소개, blog, markdown
---
안녕하세요. 이 글은 **마크다운 파일**을 정적 HTML로 변환하는 블로그의 첫 번째 글입니다. *프레임워크 없이* 순수 HTML, CSS, JavaScript만으로 만들어졌습니다.

## 지원하는 문법

이 블로그의 마크다운 파서는 아래와 같은 기본 문법을 지원합니다.

- 굵게: **이렇게 씁니다**
- 기울임: *이렇게 씁니다*
- 링크: [Anthropic 공식 사이트](https://www.anthropic.com)
- 인라인 코드: `const x = 1;`

인라인 코드 안에 `**이것은 굵게 처리되면 안 됩니다**` 같은 문법 문자가 있어도 그대로 출력되어야 합니다.

### 순서 있는 목록

1. 마크다운 파일 작성
2. `node build.js` 실행
3. `dist/` 폴더 확인

### 코드 블록

아래는 펜스 코드 블록 예시입니다. `<div>` 같은 HTML 태그가 포함되어도 이스케이프되어 그대로 텍스트로 보여야 합니다.

```javascript
function greet(name) {
  const el = document.createElement('div');
  el.textContent = `Hello, ${name}!`;
  return el;
}
```

읽어주셔서 감사합니다.
