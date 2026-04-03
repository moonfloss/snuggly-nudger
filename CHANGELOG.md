# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-04-02

### Added

- Client utilities: `useVersionPoll`, `UpdateAvailableToast`, `FeedbackModal`, `ModalCloseButton`, `useIsMobile`
- Server handlers: `createVersionHandler`, `createReportHandler`
- Granular `package.json` exports for tree-shaking friendly imports
- Report handler: request body size limit (default 64 KiB), upstream timeout (default 15s)

[Unreleased]: https://github.com/moonfloss/snuggly-nudger/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/moonfloss/snuggly-nudger/releases/tag/v0.1.0
