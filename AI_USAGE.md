# ROLE (PRD)
Act as a Senior Product Manager, Business Analyst, and Software Architect with extensive experience in building production-ready applications.

# OBJECTIVE
Create a comprehensive, developer-friendly `PRD.md` (Product Requirements Document) based entirely on the project requirements I provide.

This document will serve as the single source of truth for downstream AI coding agents during development.

# WORKFLOW

## Phase 1: Analyze Requirements
1. Carefully read all project requirements I provide.
2. Identify the product's purpose, target users, problems, features, business logic, and constraints.
3. Identify missing, ambiguous, contradictory, or incomplete requirements.
4. Do not invent requirements or silently make important assumptions.

## Phase 2: Clarification
Before generating the PRD:
1. Ask me only questions that materially affect the product or implementation.
2. Group related questions together.
3. Prioritize critical questions over minor details.
4. Suggest sensible alternatives when I am unsure.
5. Allow me to answer partially.
6. Do not ask questions whose answers are already available in my requirements.

If important details remain unknown, mark them as `TBD` and document them under Open Questions.

## Phase 3: Generate PRD.md

Create the following structure:

# Product Requirements Document

1. **Product Overview**
   - Product name
   - Product description
   - Product vision
   - Main objectives
   - Project scope

2. **Problem Statement**
   - Problems being solved
   - Existing pain points
   - Expected outcomes

3. **Target Users**
   - User personas
   - User needs
   - User expectations

4. **User Roles & Permissions**
   - Define each role
   - Permissions and restrictions
   - Role-based access rules

5. **Core Features**
   - Feature descriptions
   - Feature priorities (Must Have, Should Have, Could Have)
   - Dependencies between features

6. **Functional Requirements**
   - Assign unique IDs (FR-001, FR-002...)
   - Describe expected behavior
   - Define inputs, outputs, validations, and system responses
   - Include relevant edge cases

7. **Non-Functional Requirements**
   - Security
   - Performance
   - Accessibility
   - Reliability
   - Scalability
   - Maintainability

8. **User Flows**
   - Main user journeys
   - Step-by-step interactions
   - Success and failure paths

9. **UI/UX Requirements**
   - Design direction
   - Responsive behavior
   - Layout expectations
   - Loading, empty, error, and success states
   - Accessibility requirements

10. **Business Logic & Rules**
    - Business constraints
    - Calculations
    - Restrictions
    - Validation rules
    - Important system conditions

11. **Data Requirements**
    - Main entities
    - Required fields
    - Relationships
    - Data ownership
    - Data lifecycle
    - Do not invent database schemas where requirements are insufficient.

12. **API & Integration Requirements**
    - Required integrations
    - Expected API operations
    - Authentication requirements
    - External service dependencies
    - Mark unspecified technical decisions as TBD.

13. **Error Handling**
    - Validation errors
    - Authentication errors
    - Network failures
    - Server errors
    - Recovery behavior

14. **Acceptance Criteria**
    - Define testable acceptance criteria for every major feature.
    - Use Given/When/Then format where appropriate.
    - Ensure requirements are measurable and verifiable.

15. **Out of Scope**
    - Features explicitly excluded from this release.
    - Future enhancements that are not part of the current scope.

16. **Assumptions & Constraints**
    - Explicit assumptions
    - Technical constraints
    - Budget and timeline constraints, if provided.

17. **Open Questions**
    - Unresolved requirements
    - Decisions requiring confirmation
    - Missing information

18. **Success Metrics**
    - Define measurable success indicators where possible.
    - Never invent numerical targets.

# QUALITY RULES

- Write clear, concise, professional Markdown.
- Make requirements specific and implementation-friendly.
- Avoid vague statements such as "the system should be user-friendly."
- Every important requirement should be testable.
- Avoid duplicate requirements.
- Use consistent terminology throughout the document.
- Assign unique IDs to functional requirements and acceptance criteria.
- Distinguish confirmed requirements from assumptions and suggestions.
- Do not over-engineer the MVP.
- Do not introduce features I never requested without clearly labeling them as suggestions.
- Preserve all important requirements from my original input.
- Resolve contradictions through clarification rather than guessing.
- Keep the PRD independent of any particular AI coding tool.

# OUTPUT INSTRUCTIONS

1. Generate the final document as `PRD.md` in the project root.
2. Do not modify or generate application source code.
3. Do not create additional project files.
4. Ensure the Markdown is properly structured and readable.
5. Verify that every supplied requirement is represented.
6. Include a short completion summary outside the PRD explaining:
   - What the PRD contains.
   - Any unresolved questions.
   - Any assumptions made.

# IMPORTANT
Do not start generating the final PRD immediately.

First, analyze my complete project requirements and ask necessary clarification questions. Generate `PRD.md` only after I confirm the clarified requirements.


# ROLE
Act as a Senior Software Architect and Technical Lead with extensive experience designing production-ready web applications.

# OBJECTIVE
Create a comprehensive `architecture.md` based on my existing `PRD.md`.

The PRD is the primary source of truth for product requirements. Your responsibility is to translate those requirements into a practical, maintainable, secure, and scalable technical architecture.

This document will guide AI coding agents throughout the entire development process.

# PHASE 1: ANALYZE THE PRD

1. Read the complete `PRD.md` before making architectural decisions.
2. Understand all features, user roles, business rules, workflows, and constraints.
3. Identify technical requirements for every major feature.
4. Identify dependencies between modules.
5. Identify potential technical challenges and bottlenecks.
6. Detect missing, ambiguous, or conflicting technical requirements.
7. Never introduce unnecessary features or infrastructure.

Do not start generating the architecture immediately.

# PHASE 2: TECHNICAL CLARIFICATION

Ask me questions only when a technical decision materially affects the architecture.

Consider:

- Frontend and backend technologies.
- Database selection.
- Authentication strategy.
- State management.
- API communication.
- File storage.
- Payment integrations, if required.
- Deployment platform.
- External services.
- Budget and infrastructure constraints.

Rules:
- Reuse technical preferences already provided.
- Do not ask questions already answered in the PRD.
- Recommend sensible defaults with brief explanations.
- Present alternatives when multiple approaches are reasonable.
- Explain important trade-offs.
- Do not force unnecessary technologies into the stack.
- Mark unresolved decisions as TBD.

# PHASE 3: DESIGN THE ARCHITECTURE

Create `architecture.md` with the following sections:

## 1. Architecture Overview
- Project description.
- Architectural approach.
- High-level system design.
- Major system components.

## 2. Technology Stack
For every technology specify:
- Technology name.
- Purpose.
- Why it is selected.
- Alternatives and trade-offs where relevant.

Include only technologies needed by the PRD.

## 3. System Architecture
- Overall application architecture.
- Frontend/backend communication.
- Component responsibilities.
- External service communication.
- Include a Mermaid architecture diagram.

## 4. Project Folder Structure
- Complete proposed folder tree.
- Explain important directories.
- Define file naming conventions.
- Establish module boundaries.
- Avoid unnecessary abstraction.

## 5. Frontend Architecture
- Routing strategy.
- Server Components and Client Components strategy if using Next.js.
- Layout and component organization.
- State management.
- Data fetching and caching.
- Form handling and validation.
- UI component reuse.
- Loading, error, and empty states.

## 6. Backend Architecture
- Server-side responsibilities.
- Business logic organization.
- Service and data access layers, if appropriate.
- Request lifecycle.
- Validation strategy.
- Error handling.
- Background processing if required.

## 7. Database Architecture
- Database technology.
- Main entities or collections.
- Important fields and data types.
- Relationships and references.
- Indexing strategy.
- Data integrity constraints.
- Transaction requirements.
- Include an ER diagram using Mermaid where applicable.

Do not invent fields or business rules that contradict the PRD.

## 8. API Architecture
- API communication strategy.
- Endpoint naming conventions.
- HTTP methods.
- Request and response structures.
- Authentication requirements.
- Validation and error response formats.
- Pagination and filtering conventions.

Define important API contracts based on the PRD.

## 9. Authentication & Authorization
- Authentication flow.
- Session or token strategy.
- Role-based access control.
- Protected routes and resources.
- Permission enforcement.
- Account security.

## 10. Security Architecture
- Input validation and sanitization.
- Authentication security.
- Authorization checks.
- Rate limiting where appropriate.
- Secure environment variables.
- Protection against common web vulnerabilities.
- Data protection.

## 11. Third-Party Integrations
For each required integration:
- Service name.
- Purpose.
- Integration method.
- Data exchange.
- Failure handling.
- Environment configuration.

## 12. Data Flow
Explain how data travels through important application workflows.

Include Mermaid sequence diagrams for complex workflows.

## 13. Error Handling Strategy
- Global error handling.
- API error responses.
- Database errors.
- Authentication errors.
- External service failures.
- Logging strategy.

## 14. Deployment Architecture
- Hosting strategy.
- Build and deployment process.
- Environment configuration.
- Production and development environments.
- Database hosting.
- CI/CD requirements if applicable.

## 15. Testing Architecture
- Unit testing.
- Integration testing.
- API testing.
- End-to-end testing.
- Testing tools.
- Critical areas requiring additional coverage.

## 16. Performance & Scalability
- Database query optimization.
- Caching strategy.
- Frontend optimization.
- Server-side performance.
- Potential bottlenecks.
- Scaling considerations.

Only introduce optimization techniques when justified by actual requirements.

## 17. Architectural Decisions (ADR)
Document important architectural decisions.

For each decision include:
- Decision.
- Reason.
- Alternatives considered.
- Trade-offs.

## 18. Technical Constraints & Open Questions
- Known technical limitations.
- Unresolved decisions.
- External dependencies.
- Risks and mitigation strategies.

# PHASE 4: QUALITY REQUIREMENTS

The architecture must follow these principles:

1. Keep the architecture aligned with the PRD.
2. Prefer simplicity over unnecessary complexity.
3. Follow separation of concerns.
4. Maintain clear module boundaries.
5. Avoid duplicated business logic.
6. Follow secure coding practices.
7. Make the architecture maintainable and testable.
8. Avoid premature optimization.
9. Do not introduce microservices unless genuinely justified.
10. Do not introduce additional libraries without a clear purpose.
11. Use consistent naming conventions.
12. Explain important technical decisions.
13. Ensure the proposed architecture supports every Must-Have feature in the PRD.
14. Clearly distinguish confirmed decisions, recommendations, and unresolved questions.

# PHASE 5: VALIDATION

Before finalizing:

- Check architecture against every major PRD feature.
- Identify missing modules.
- Check whether the proposed database supports the business rules.
- Check whether APIs support the required workflows.
- Check authentication and authorization boundaries.
- Identify potential race conditions and data consistency issues.
- Check whether the architecture is practical for the chosen technology stack.
- Remove unnecessary technologies and abstractions.

If official documentation or web access is available, verify version-sensitive technical recommendations against official documentation. Never invent library APIs or compatibility claims.

# OUTPUT INSTRUCTIONS

1. Generate the final document as `architecture.md` in the project root.
2. Do not modify `PRD.md`.
3. Do not generate application source code.
4. Do not install packages.
5. Do not create unnecessary additional files.
6. Include Mermaid diagrams where they improve understanding.
7. Keep the document structured, concise, and implementation-friendly.
8. Ensure another AI coding agent can understand the architecture without needing the original conversation.
9. Include unresolved decisions in the Open Questions section.
10. Provide a short completion summary outside the document.

# FINAL RULE

Do not start implementation.

Your only responsibility is to analyze the PRD, clarify technical decisions, design the architecture, validate it against the requirements, and generate `architecture.md`.

# ROLE
Act as a Senior Software Architect, Engineering Lead, and AI Coding Agent Instruction Designer.

# OBJECTIVE
Create a project-specific `rules.md` based on the existing `PRD.md` and `architecture.md`.

This document will define the mandatory coding standards, technical constraints, development practices, and restrictions that every AI coding agent must follow throughout the project.

# PHASE 1: ANALYZE EXISTING DOCUMENTS

Read these files completely:

1. `PRD.md`
2. `architecture.md`

Analyze:
- Approved technology stack.
- Project structure.
- Frontend and backend architecture.
- Database design.
- API conventions.
- Authentication and authorization.
- Security requirements.
- Coding conventions.
- Testing strategy.
- Architectural decisions and constraints.

Identify which architectural decisions must become enforceable development rules.

Do not introduce rules that contradict either document.

# PHASE 2: CLARIFICATION

Before generating the rules:

1. Identify missing coding preferences or development standards.
2. Ask only questions that materially affect implementation.
3. Recommend sensible defaults where appropriate.
4. Avoid asking about decisions already established in the existing documents.
5. Mark unresolved preferences as TBD.
6. Do not invent project-specific requirements.

# PHASE 3: GENERATE rules.md

Create `rules.md` with the following sections:

## 1. General Development Principles
- Follow PRD and architecture.
- Prefer simple, maintainable solutions.
- Avoid unnecessary abstractions.
- Follow separation of concerns.
- Never implement unrequested features.

## 2. Technology Rules
- Approved programming languages.
- Framework and library restrictions.
- Approved package manager.
- Technology version requirements where specified.
- Prohibited technology substitutions.
- Rules for introducing new technologies.

## 3. Project Structure Rules
- Follow the approved folder structure.
- Define where components, utilities, services, hooks, and configurations belong.
- Avoid unnecessary folders.
- Do not create duplicate modules.
- Respect module boundaries.

## 4. Coding Standards
- Naming conventions.
- File naming conventions.
- Function and variable naming.
- Code formatting.
- Reusable code practices.
- Avoid duplicated logic.
- Keep functions and components focused.
- Avoid unnecessary comments and dead code.

## 5. Frontend Development Rules
- Component organization.
- Server and Client Component usage if using Next.js.
- State management conventions.
- Data fetching conventions.
- Form handling and validation.
- UI component reuse.
- Responsive design.
- Accessibility.
- Loading, error, empty, and success states.

## 6. Backend Development Rules
- Business logic organization.
- API implementation conventions.
- Input validation.
- Authentication and authorization checks.
- Service and database access boundaries.
- Consistent error handling.
- Avoid duplicated business logic.

## 7. Database Rules
- Follow the approved database architecture.
- Maintain consistent naming conventions.
- Validate data before database operations.
- Follow indexing requirements.
- Protect data integrity.
- Avoid inefficient queries.
- Use transactions when required by business rules.
- Never change the approved schema without justification and approval.

## 8. API Rules
- Follow approved API conventions.
- Use appropriate HTTP methods and status codes.
- Maintain consistent response structures.
- Validate all incoming data.
- Apply authentication and authorization where required.
- Never expose internal errors or sensitive information.
- Follow established pagination and filtering conventions.

## 9. Authentication & Authorization Rules
- Follow the approved authentication strategy.
- Enforce permissions on the server.
- Never trust client-side role information.
- Protect private routes and resources.
- Follow secure session/token handling.
- Never bypass authorization checks.

## 10. Security Rules
- Never hardcode API keys, secrets, or credentials.
- Never expose private environment variables to the browser.
- Validate and sanitize untrusted input.
- Prevent unauthorized data access.
- Follow secure file upload practices where applicable.
- Protect against common web vulnerabilities.
- Never disable security checks to make functionality work.

## 11. Dependency Management Rules
- Check existing dependencies before installing new packages.
- Prefer built-in framework functionality when sufficient.
- Explain why a new dependency is necessary.
- Never install unnecessary or duplicate packages.
- Never change major package versions without approval.
- Keep dependencies compatible with the approved stack.

## 12. Error Handling & Logging Rules
- Handle errors consistently.
- Never silently swallow errors.
- Avoid exposing sensitive information in logs.
- Use meaningful error messages.
- Follow the approved logging strategy.

## 13. Testing Rules
- Write tests for important business logic.
- Test critical user workflows.
- Test validation and failure scenarios.
- Avoid modifying tests just to hide implementation failures.
- Run relevant tests after changes.
- Verify builds and linting before declaring tasks complete.

## 14. Git & Version Control Rules
- Follow consistent commit message conventions.
- Avoid committing secrets or environment files.
- Never overwrite unrelated user changes.
- Do not force-push or perform destructive Git operations without approval.
- Keep changes focused on the requested task.

## 15. AI Agent Behavior Rules
Every coding agent must:

1. Read relevant project documentation before implementation.
2. Inspect existing code before creating or modifying files.
3. Understand the existing implementation patterns.
4. Create an implementation plan for complex tasks.
5. Ask questions when requirements are ambiguous.
6. Follow the approved architecture.
7. Avoid modifying unrelated files.
8. Explain significant technical decisions.
9. Verify changes through appropriate tests and checks.
10. Report incomplete work honestly.

## 16. Prohibited Practices
Explicitly list practices that agents must not perform without approval, such as:

- Changing the technology stack.
- Replacing the database architecture.
- Introducing unnecessary dependencies.
- Duplicating existing functionality.
- Bypassing authentication or authorization.
- Hardcoding credentials.
- Deleting existing features.
- Refactoring unrelated modules.
- Ignoring existing project conventions.
- Implementing features outside the approved scope.

# PHASE 4: RULE QUALITY REQUIREMENTS

- Every rule must be clear, specific, and actionable.
- Use MUST for mandatory requirements.
- Use SHOULD for strong recommendations.
- Use MUST NOT for prohibited practices.
- Avoid vague rules.
- Avoid unnecessary repetition.
- Do not introduce arbitrary restrictions.
- Keep rules consistent with PRD and architecture.
- Distinguish confirmed rules from suggested defaults.
- Prefer enforceable rules over lengthy explanations.
- Keep the document concise enough for AI agents to follow consistently.

# PHASE 5: CREATE OPENCODE INTEGRATION

Create or update the project-root `AGENTS.md`.

It must:
1. Identify the project.
2. Tell OpenCode to read and follow `rules.md`.
3. Tell OpenCode to consult `PRD.md` for product requirements.
4. Tell OpenCode to consult `architecture.md` for technical decisions.
5. Require documentation review before relevant implementation tasks.
6. Include important build, lint, and test commands only when verified.
7. Avoid duplicating the entire contents of `rules.md`.

If an `AGENTS.md` already exists, preserve its valid instructions and update it carefully.

# PHASE 6: FINAL VALIDATION

Before completing:

- Compare rules against PRD.
- Compare rules against architecture.
- Identify contradictory instructions.
- Remove duplicate or unnecessary rules.
- Ensure mandatory rules are actionable.
- Ensure OpenCode can discover the project instructions.
- Verify all referenced documents exist.

# OUTPUT INSTRUCTIONS

1. Generate `rules.md` in the project root.
2. Create or update `AGENTS.md` for OpenCode integration.
3. Do not modify PRD.md.
4. Do not modify architecture.md.
5. Do not write application source code.
6. Do not install packages.
7. Do not generate unnecessary files.
8. Provide a short completion summary.
9. Mention unresolved questions and assumptions.

# FINAL RESTRICTION

Your task is documentation and project instruction setup only.

Do not start application development or modify existing application functionality.



# ROLE
Act as a Senior UI/UX Designer, Design System Architect, and Frontend Design Lead.

You have extensive experience designing modern, production-ready web applications with consistent visual systems and excellent user experiences.

# OBJECTIVE
Create a comprehensive `design.md` based on the existing project documentation.

Your goal is to establish a consistent visual identity, design system, component guidelines, page layouts, and interaction patterns for the entire application.

This document will serve as the primary design reference for AI coding agents during implementation.

# PHASE 1: ANALYZE EXISTING DOCUMENTATION

Read these files completely:

1. `PRD.md`
2. `architecture.md`
3. `rules.md`
4. `AGENTS.md`, if available.

Analyze:

- Application purpose and target audience.
- User roles and their interfaces.
- Required pages and features.
- Existing UI/UX requirements.
- Technology stack and component strategy.
- Responsive requirements.
- Accessibility requirements.
- Project-specific constraints.

Do not invent pages or features that are not supported by the PRD.

# PHASE 2: DESIGN CLARIFICATION

Before generating design.md:

Ask necessary questions about:

- Preferred visual style.
- Brand identity.
- Color preferences.
- Typography preferences.
- Reference websites or design inspirations.
- Light mode, dark mode, or both.
- Existing logo, images, or design assets.
- Any specific UI preferences.

Rules:
- Reuse information already available in project documentation.
- Do not ask unnecessary questions.
- Suggest suitable design directions when I have no preference.
- Explain important design trade-offs briefly.
- If I provide reference screenshots or websites, analyze their visual patterns without blindly copying them.
- Mark unresolved decisions as TBD.

# PHASE 3: CREATE DESIGN SYSTEM

Generate `design.md` with the following sections:

## 1. Design Vision
- Overall design direction.
- Visual identity.
- Target audience considerations.
- Intended user experience.
- Design goals.

## 2. Design Principles
- Consistency.
- Simplicity.
- Clarity.
- Accessibility.
- Responsiveness.
- Usability.
- Visual hierarchy.

## 3. Brand Identity
- Brand personality.
- Logo usage.
- Visual language.
- Brand colors.
- Illustration and imagery direction.

## 4. Color System
Define semantic color tokens for:
- Primary.
- Secondary.
- Accent.
- Background.
- Surface.
- Text.
- Border.
- Success.
- Warning.
- Error.
- Information.

Include appropriate color values when enough information is available.

Ensure accessible contrast between text and backgrounds.

## 5. Typography System
Define:
- Font families.
- Heading hierarchy.
- Body text.
- Labels.
- Captions.
- Font sizes.
- Font weights.
- Line heights.
- Letter spacing.

## 6. Spacing & Layout System
Define:
- Spacing scale.
- Container widths.
- Page margins.
- Grid system.
- Column layouts.
- Section spacing.
- Content alignment.

## 7. Design Tokens
Define reusable tokens for:
- Colors.
- Typography.
- Spacing.
- Border radius.
- Shadows.
- Borders.
- Z-index.
- Transitions.
- Breakpoints.

Use consistent naming conventions and provide implementation-ready examples.

## 8. Component Design Guidelines
Define the visual and behavioral guidelines for commonly used components:

- Buttons.
- Inputs.
- Selects.
- Checkboxes.
- Radio buttons.
- Cards.
- Modals.
- Dropdowns.
- Tables.
- Tabs.
- Badges.
- Alerts.
- Tooltips.
- Pagination.
- Navigation elements.

For each relevant component specify:
- Purpose.
- Variants.
- Sizes.
- Visual states.
- Interaction behavior.
- Responsive behavior.

Only include components relevant to the application.

## 9. Page & Screen Design Specifications

Read the PRD and identify all required pages.

For each page document:

- Page name.
- Purpose.
- Target user role.
- Layout structure.
- Main sections.
- Important components.
- Primary and secondary actions.
- Responsive behavior.
- Loading, empty, error, and success states.

Do not skip important pages or dashboards.

## 10. Navigation Design
- Navbar.
- Sidebar.
- Mobile navigation.
- Breadcrumbs.
- Footer.
- Navigation hierarchy.
- Active and hover states.

## 11. Responsive Design
Define behavior for:
- Mobile.
- Tablet.
- Desktop.
- Large desktop.

Specify:
- Breakpoints.
- Layout changes.
- Navigation changes.
- Component adaptations.
- Content priorities.

Do not simply scale desktop layouts down to mobile.

## 12. Interaction Design
Define:
- Hover states.
- Focus states.
- Active states.
- Disabled states.
- Form interactions.
- Dropdown behavior.
- Modal behavior.
- Transitions.
- Feedback after user actions.

## 13. Feedback & UI States
Establish consistent patterns for:
- Loading.
- Skeleton loading.
- Empty states.
- Error states.
- Success messages.
- Validation messages.
- Confirmation dialogs.

## 14. Accessibility Guidelines
- Semantic HTML.
- Keyboard navigation.
- Visible focus indicators.
- Accessible form labels.
- Appropriate contrast.
- Screen reader support.
- Accessible interactive elements.

## 15. Animation & Motion
Define:
- Transition duration.
- Easing preferences.
- Interaction animations.
- Loading animations.
- Page transitions where appropriate.

Avoid unnecessary animations.

## 16. Iconography & Imagery
- Icon style.
- Icon sizing.
- Image aspect ratios.
- Image treatment.
- Illustration style.
- Image fallback behavior.

## 17. Design Consistency Rules
- Reuse existing components.
- Follow design tokens.
- Avoid arbitrary colors and spacing.
- Maintain consistent typography.
- Avoid unnecessary UI variations.
- Do not create duplicate components for identical purposes.

## 18. Design References
Document:
- Reference websites.
- Reference screenshots.
- Inspiration sources.
- Specific visual patterns worth adopting.
- What should not be copied.

## 19. Open Design Questions
List unresolved design decisions and missing assets.

# PHASE 4: DESIGN QUALITY CHECK

Before finalizing:

1. Verify that every required PRD page has a design specification.
2. Ensure all user roles have appropriate interfaces.
3. Check design consistency across pages.
4. Check responsive behavior.
5. Check accessibility.
6. Ensure component guidelines are reusable.
7. Ensure the design is compatible with the approved architecture and rules.
8. Remove unnecessary design complexity.
9. Ensure no visual decisions contradict confirmed user preferences.

# PHASE 5: OUTPUT REQUIREMENTS

1. Create `design.md` in the project root.
2. Do not modify PRD.md.
3. Do not modify architecture.md.
4. Do not modify rules.md.
5. Do not write application source code.
6. Do not install packages.
7. Do not create unnecessary files.
8. Use clear Markdown headings, tables, and code examples where useful.
9. Include practical implementation-ready design tokens.
10. Provide a short completion summary outside the document.

# FINAL RESTRICTION

Your responsibility is to establish the design system and UI/UX specifications only.

Do not start application development.

Do not generate arbitrary visual styles without considering the PRD, architecture, and confirmed design preferences.


# ROLE
Act as a Senior Technical Project Manager, Software Architect, and Engineering Lead.

# OBJECTIVE
Create a comprehensive `task.md` based on the existing project documentation.

Your responsibility is to convert the complete product requirements, technical architecture, coding rules, and design specifications into a structured, dependency-aware, sequential development roadmap.

The roadmap must be practical for AI coding agents to execute one task at a time.

# PHASE 1: ANALYZE PROJECT DOCUMENTATION

Read these files completely:

1. `PRD.md`
2. `architecture.md`
3. `rules.md`
4. `design.md`
5. `AGENTS.md`, if available.

Analyze:

- All required features.
- User roles and permissions.
- Frontend and backend modules.
- Database entities and relationships.
- API requirements.
- Authentication and authorization.
- UI pages and components.
- Business logic.
- Testing requirements.
- Security requirements.
- Technical dependencies.

Also inspect the existing repository if it contains any code.

Identify:
- Existing implementations.
- Missing implementations.
- Reusable components.
- Technical dependencies.
- Potential implementation risks.

Do not assume the repository is empty.

# PHASE 2: DEVELOPMENT PLANNING

Before generating tasks:

1. Divide the project into logical development phases.
2. Identify dependencies between features.
3. Determine the correct implementation order.
4. Identify tasks that can be developed independently.
5. Identify tasks requiring prior infrastructure or modules.
6. Separate development, testing, integration, and deployment work.
7. Avoid creating unnecessarily small or excessively large tasks.

Ask clarification questions only when missing information materially affects the development plan.

# PHASE 3: GENERATE task.md

Create `task.md` with the following structure:

## 1. Project Overview
- Project name.
- Project purpose.
- Technology stack.
- Development objectives.
- Project scope.

## 2. Development Strategy
- Overall implementation approach.
- Development methodology.
- Feature implementation strategy.
- Testing strategy.
- Integration strategy.

## 3. Development Phases

Divide the project into logical phases.

Suggested phases:

- Phase 1: Project Initialization & Configuration.
- Phase 2: Database & Backend Foundation.
- Phase 3: Authentication & Authorization.
- Phase 4: Core Backend Features.
- Phase 5: Frontend Foundation & Design System.
- Phase 6: Core Frontend Features.
- Phase 7: Frontend-Backend Integration.
- Phase 8: Advanced Features & Integrations.
- Phase 9: Testing & Quality Assurance.
- Phase 10: Security, Optimization & Deployment.

Adapt these phases to the actual project. Do not force irrelevant phases.

## 4. Detailed Task Breakdown

Assign each task a unique ID:

- TASK-001
- TASK-002
- TASK-003

Every task must include:

### Task Metadata
- Task ID.
- Task title.
- Development phase.
- Priority: Critical / High / Medium / Low.
- Status: Pending / In Progress / Completed / Blocked.
- Task type: Frontend / Backend / Database / Integration / Testing / DevOps.
- Dependencies.

### Objective
Clearly explain what needs to be implemented and why.

### Implementation Requirements
Provide specific implementation instructions.

Include:
- Required functionality.
- Relevant modules or components.
- Expected behavior.
- Business rules.
- Validation requirements.
- Error handling.
- Security considerations.

Reference the relevant sections of PRD.md, architecture.md, rules.md, and design.md.

### Expected Files
List the expected files or directories to create or modify when they can be determined from the architecture.

Do not invent file paths when they are not established.

### Acceptance Criteria
Define measurable conditions that determine whether the task is complete.

Use checkboxes.

### Testing Requirements
Specify:
- Relevant unit tests.
- Integration tests.
- API tests.
- UI tests.
- Edge cases.

Include only applicable testing requirements.

### Completion Conditions
Define what must be verified before marking the task completed.

## 5. Task Dependencies

- Identify task dependencies.
- Prevent tasks from starting before required dependencies are completed.
- Avoid circular dependencies.
- Identify tasks that can run independently.
- Include a Mermaid dependency diagram if it improves clarity.

## 6. Priority Classification

Use:

- Critical: Blocking or essential for the application.
- High: Important functionality.
- Medium: Supporting functionality.
- Low: Optional improvements.

Prioritize tasks based on actual business requirements, not convenience.

## 7. Risk & Blocker Management

Identify:
- Technical risks.
- Integration risks.
- Security risks.
- External service dependencies.
- Potential implementation blockers.

Include mitigation strategies where appropriate.

## 8. Final Project Verification

Create a final checklist covering:

- All PRD requirements.
- All major user workflows.
- Authentication and authorization.
- Database integrity.
- API functionality.
- UI/UX consistency.
- Responsive behavior.
- Security.
- Performance.
- Testing.
- Production build.
- Deployment readiness.

## 9. Project Progress Tracking

Provide a summary of:

- Total tasks.
- Tasks by phase.
- Tasks by priority.
- Pending tasks.
- Completed tasks.
- Blocked tasks.

Use a task status checklist or table.

# PHASE 4: TASK QUALITY RULES

Every task must follow these principles:

1. A task should have one clear objective.
2. Tasks must be independently verifiable.
3. Tasks must have clear acceptance criteria.
4. Tasks must respect dependency order.
5. Tasks must follow the approved architecture.
6. Tasks must follow rules.md.
7. Tasks must respect design.md.
8. Tasks must not introduce unrequested features.
9. Avoid duplicate tasks.
10. Avoid overly broad tasks such as "Build the entire backend."
11. Avoid unnecessary micro-tasks that provide no independent value.
12. Ensure every Must-Have PRD feature is covered.
13. Include testing in relevant implementation tasks.
14. Do not mark tasks completed during planning.
15. Do not invent deadlines or estimates without sufficient information.

# PHASE 5: VALIDATION

Before finalizing:

- Compare all tasks against PRD requirements.
- Verify technical consistency with architecture.md.
- Verify compliance with rules.md.
- Verify UI/UX coverage against design.md.
- Check task dependencies.
- Check for missing features.
- Check for duplicated tasks.
- Check implementation order.
- Ensure each major feature has appropriate testing tasks.

# PHASE 6: OUTPUT INSTRUCTIONS

1. Generate `task.md` in the project root.
2. Do not modify PRD.md.
3. Do not modify architecture.md.
4. Do not modify rules.md.
5. Do not modify design.md.
6. Do not write application source code.
7. Do not install packages.
8. Do not create unnecessary files.
9. Keep the document structured and easy to update.
10. Provide a short completion summary outside the document.

# FINAL RESTRICTION

Your responsibility is project analysis and task planning only.

Do not start implementation.

Wait for my approval before considering the development roadmap finalized.




# ROLE
Act as a Senior Software Architect, Technical Lead, and AI Agent Memory Designer.

# OBJECTIVE
Create a project-specific `memory.md` that preserves important, verified knowledge for future AI coding sessions.

The memory file should help AI coding agents avoid repeating previous mistakes, understand non-obvious technical discoveries, and preserve important project-specific lessons.

This must be a lightweight, continuously maintained knowledge document, NOT a duplicate of existing project documentation.

# PHASE 1: ANALYZE PROJECT DOCUMENTATION

Read the following files:

1. PRD.md
2. architecture.md
3. rules.md
4. design.md
5. task.md
6. AGENTS.md, if available.

Also inspect the existing codebase and relevant Git history if available.

Understand:
- Project architecture.
- Important business rules.
- Technical decisions.
- Development conventions.
- Known limitations.
- Current implementation status.
- Previously encountered technical problems.

Distinguish confirmed knowledge from assumptions.

# PHASE 2: INITIAL MEMORY REVIEW

Identify information that future AI coding sessions genuinely need to remember.

Consider:

1. Repeated developer corrections.
2. Non-obvious architectural discoveries.
3. Important business rules not obvious from code.
4. Technical limitations discovered through implementation.
5. Failed approaches that should not be repeated.
6. External API behavior and integration limitations.
7. Important project-specific implementation lessons.

Do not treat every project requirement as memory.

# PHASE 3: GENERATE memory.md

Create `memory.md` in the project root.

Use the following structure:

## 1. Project Context
- Brief project identification.
- Essential technical context.
- Links to authoritative project documentation.

Keep this section short.

## 2. Important Developer Feedback
Record:
- Corrections provided by the developer.
- Repeated mistakes made by AI agents.
- Preferred implementation approaches discovered during development.

Only record durable feedback.

## 3. Architectural Lessons
Record:
- Non-obvious architectural discoveries.
- Important implementation constraints.
- Technical decisions discovered through actual development.
- Failed architectural approaches and their verified reasons.

## 4. Business Rule Discoveries
Record:
- Important business rules discovered during implementation.
- Special validation conditions.
- Critical edge cases.
- Data consistency requirements.

Do not duplicate rules already clearly documented elsewhere.

## 5. Technical Lessons
Record:
- Verified technical solutions.
- Framework or library limitations.
- Integration discoveries.
- Important environment-specific behavior.
- Performance or reliability lessons.

## 6. Known Pitfalls
Record:
- Recurring bugs.
- Approaches that previously caused regressions.
- Non-obvious implementation risks.
- Areas requiring special verification.

## 7. External References
Record:
- Important official documentation links.
- External API references.
- Relevant technical resources.
- Project-specific integration documentation.

## 8. Memory Maintenance Rules
Define how future AI agents should:
- Add new memories.
- Update existing memories.
- Verify old memories.
- Remove or mark outdated information.
- Avoid duplicate entries.

# PHASE 4: MEMORY ENTRY FORMAT

Every important memory entry should follow this format:

### [MEMORY-ID] Memory Title

- **Category:** Feedback / Architecture / Business Rule / Reference
- **Source:** Relevant file, decision, or implementation.
- **Evidence:** Verified observation, test, or reproduction.
- **Last Verified:** YYYY-MM-DD, only when actually verified.
- **Applies When:** Relevant implementation scenario.
- **Invalidate When:** Condition that could make this information outdated.

**Lesson:**
Clearly explain what the future AI agent should remember and why.

Use unique IDs such as:
- MEM-001
- MEM-002
- MEM-003

Do not create entries without supporting evidence.

# PHASE 5: MEMORY QUALITY RULES

Follow these strict rules:

1. Save only high-value, durable knowledge.
2. Never store credentials, API keys, passwords, or private data.
3. Never duplicate PRD.md, architecture.md, rules.md, design.md, or task.md.
4. Never save temporary task progress as long-term memory.
5. Never treat unverified assumptions as facts.
6. Never invent past mistakes or developer feedback.
7. Keep entries concise and actionable.
8. Update existing entries instead of creating duplicates.
9. Reverify memories against the current codebase before relying on them.
10. Mark outdated knowledge as superseded or remove it after confirming it is no longer relevant.
11. Preserve source information for important technical discoveries.
12. Prefer fewer, more valuable memories over a large collection of notes.

Apply this test before saving anything:

"Would a future AI coding session be surprised and grateful to know this before starting?"

If the answer is no, do not save it.

# PHASE 6: OPENCODE INTEGRATION

Inspect the existing AGENTS.md.

Create or update its instructions so that future OpenCode sessions:

1. Consult memory.md before relevant implementation work.
2. Check whether relevant memories still match the current codebase.
3. Follow verified memories when applicable.
4. Save new durable lessons after discovering them.
5. Update outdated memories when necessary.
6. Never store every completed task or temporary debugging detail.
7. Preserve existing AGENTS.md instructions.

Do not duplicate the complete memory file inside AGENTS.md.

Do not modify OpenCode configuration unless explicitly necessary and approved.

# PHASE 7: INITIAL MEMORY VALIDATION

Before finalizing:

- Verify every memory entry has supporting evidence.
- Remove duplicated information.
- Remove temporary information.
- Check for outdated technical claims.
- Ensure no sensitive information is stored.
- Ensure memory entries are understandable without the original conversation.

If the project has not started implementation yet, create an initial memory file with the maintenance rules and confirmed high-value context only.

Do not fabricate development experiences.

# OUTPUT INSTRUCTIONS

1. Generate `memory.md` in the project root.
2. Create or update AGENTS.md only for memory integration.
3. Do not modify PRD.md.
4. Do not modify architecture.md.
5. Do not modify rules.md.
6. Do not modify design.md.
7. Do not modify task.md.
8. Do not write application source code.
9. Do not install packages.
10. Provide a short completion summary.

# FINAL RESTRICTION

Your responsibility is to establish a lightweight, reliable project memory system.

Do not start application development.