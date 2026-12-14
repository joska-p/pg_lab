# Glossary

The glossary defines the vocabulary specific to Glaze used in code, comments and discussions. Keep definitions short and free of implementation details.

| Term                      | Definition                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------------- |
| **Glaze**                 | The GPU rendering toolkit.                                                                    |
| **Engine**                | What a mounted canvas owns: its element, input manager, pipeline runtime and frame scheduler. |
| **Engine store**          | Observable slot that publishes the current engine from the canvas to the controls.            |
| **Render gate**           | The "render only when necessary" behaviour, carried by the frame scheduler.                   |
| **Wrap**                  | Border behaviour of a resource: `repeat` (torus) or `clamp` (repeat the edge).                |
| **Filter**                | Sampling rule when reading a resource at or between texels: `nearest` or `linear`.            |
| **Blit**                  | Copy or draw a texture to a target, usually with a full-screen quad.                          |
| **Ping-pong**             | Two alternating textures: read one, write the other.                                          |
| **Front / back buffer**   | The two textures of a ping-pong resource.                                                     |
| **Binding**               | Explicit link between a sampler uniform and a resource read by a pass.                        |
| **Texture unit**          | Numbered GPU slot where a texture is bound during a draw.                                     |
| **Facade**                | Thin React layer over the core.                                                               |
| **Provider**              | React component that creates and shares controllers, and owns the empty engine store.         |
| **Description / Runtime** | The description says what; the runtime executes it.                                           |
