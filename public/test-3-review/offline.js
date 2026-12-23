var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
(function () {
    'use strict';
    var quizPath = '/test-3-review';
    var quizUrl = new URL(quizPath + '/', self.location.origin).href;
    var cacheName = 'bodee-test-3-review-offline-v1';
    var revision = '10';
    self.addEventListener('install', function (event) { return event.waitUntil(self.skipWaiting()); });
    self.addEventListener('activate', function (event) { return event.waitUntil(self.clients.claim()); });
    function isQuiz(response) {
        return (response === null || response === void 0 ? void 0 : response.ok) && response.headers.get('X-Bodee-Quiz') === 'test-3-review';
    }
    function savedQuiz() {
        return caches.match(quizUrl, { cacheName: cacheName });
    }
    function isCurrentQuiz(response) {
        return isQuiz(response) && response.headers.get('X-Bodee-Quiz-Revision') === revision;
    }
    function isQuizPage(url) {
        return url.origin === self.location.origin && [quizPath, quizPath + '/'].includes(url.pathname);
    }
    function handleMessage(action, requestedVersion) {
        return __awaiter(this, void 0, void 0, function () {
            var response, cache, _a, _b;
            return __generator(this, function (_c) {
                switch (_c.label) {
                    case 0:
                        if (!(action === 'quiz-save-offline')) return [3 /*break*/, 4];
                        if (requestedVersion && requestedVersion !== revision)
                            throw new Error('Quiz update changed');
                        return [4 /*yield*/, fetch(quizUrl, { cache: 'no-store', credentials: 'omit', redirect: 'error' })];
                    case 1:
                        response = _c.sent();
                        if (!isCurrentQuiz(response))
                            throw new Error('Unexpected quiz version');
                        return [4 /*yield*/, caches.open(cacheName)];
                    case 2:
                        cache = _c.sent();
                        return [4 /*yield*/, cache.put(quizUrl, response)];
                    case 3:
                        _c.sent();
                        _c.label = 4;
                    case 4:
                        _a = Boolean;
                        _b = isCurrentQuiz;
                        return [4 /*yield*/, savedQuiz()];
                    case 5: return [2 /*return*/, _a.apply(void 0, [_b.apply(void 0, [_c.sent()])])];
                }
            });
        });
    }
    self.addEventListener('message', function (event) {
        var _a, _b, _c;
        var port = event.ports[0];
        var action = (_a = event.data) === null || _a === void 0 ? void 0 : _a.action;
        if (!port || !['quiz-save-offline', 'quiz-offline-status'].includes(action))
            return;
        if (!((_b = event.source) === null || _b === void 0 ? void 0 : _b.url) || !isQuizPage(new URL(event.source.url)))
            return;
        event.waitUntil(handleMessage(action, (_c = event.data) === null || _c === void 0 ? void 0 : _c.version).then(function (saved) { return port.postMessage({ ok: true, saved: saved }); }, function () { return port.postMessage({ ok: false }); }));
    });
    function openQuiz(request, url) {
        return __awaiter(this, void 0, void 0, function () {
            var saved, _a, destination, controller, timeout, response, _b;
            return __generator(this, function (_c) {
                switch (_c.label) {
                    case 0:
                        _c.trys.push([0, 2, , 3]);
                        return [4 /*yield*/, savedQuiz()];
                    case 1:
                        saved = _c.sent();
                        return [3 /*break*/, 3];
                    case 2:
                        _a = _c.sent();
                        return [3 /*break*/, 3];
                    case 3:
                        destination = url.pathname === quizPath ? new URL(url.search, quizUrl).href : request;
                        if (!isQuiz(saved))
                            return [2 /*return*/, fetch(destination, { cache: 'no-store' })];
                        controller = typeof AbortController === 'function' ? new AbortController() : null;
                        timeout = controller && setTimeout(function () { return controller.abort(); }, 8000);
                        _c.label = 4;
                    case 4:
                        _c.trys.push([4, 6, 7, 8]);
                        return [4 /*yield*/, fetch(destination, { cache: 'no-store', signal: controller === null || controller === void 0 ? void 0 : controller.signal })];
                    case 5:
                        response = _c.sent();
                        return [2 /*return*/, isQuiz(response) ? response : saved];
                    case 6:
                        _b = _c.sent();
                        return [2 /*return*/, saved];
                    case 7:
                        if (timeout)
                            clearTimeout(timeout);
                        return [7 /*endfinally*/];
                    case 8: return [2 /*return*/];
                }
            });
        });
    }
    self.addEventListener('fetch', function (event) {
        var request = event.request;
        if (request.method !== 'GET' || request.mode !== 'navigate')
            return;
        var url = new URL(request.url);
        if (isQuizPage(url))
            event.respondWith(openQuiz(request, url));
    });
}());
