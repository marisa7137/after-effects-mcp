import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { execSync } from "child_process";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { z } from "zod";
import { fileURLToPath } from 'url';

// Create an MCP server
const server = new McpServer({
  name: "AfterEffectsServer",
  version: "1.0.0"
});

// ES Modules replacement for __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Define paths
const SCRIPTS_DIR = path.join(__dirname, "scripts");
const TEMP_DIR = path.join(__dirname, "temp");

// Get the correct directory for AE bridge files
// Use ~/Documents/ae-mcp-bridge for reliable cross-process access
function getAETempDir(): string {
  const homeDir = os.homedir();
  const bridgeDir = path.join(homeDir, 'Documents', 'ae-mcp-bridge');
  // Ensure the directory exists
  if (!fs.existsSync(bridgeDir)) {
    fs.mkdirSync(bridgeDir, { recursive: true });
  }
  return bridgeDir;
}

// Headless CLI execution has been removed. All interactions are routed through the Bridge panel.

// Helper function to read results from After Effects temp file
function readResultsFromTempFile(): string {
  try {
    const tempFilePath = path.join(getAETempDir(), 'ae_mcp_result.json');
    
    // Add debugging info
    console.error(`Checking for results at: ${tempFilePath}`);
    
    if (fs.existsSync(tempFilePath)) {
      // Get file stats to check modification time
      const stats = fs.statSync(tempFilePath);
      console.error(`Result file exists, last modified: ${stats.mtime.toISOString()}`);
      
      const content = fs.readFileSync(tempFilePath, 'utf8');
      console.error(`Result file content length: ${content.length} bytes`);
      
      // If the result file is older than 30 seconds, warn the user
      const thirtySecondsAgo = new Date(Date.now() - 30 * 1000);
      if (stats.mtime < thirtySecondsAgo) {
        console.error(`WARNING: Result file is older than 30 seconds. After Effects may not be updating results.`);
        return JSON.stringify({ 
          warning: "Result file appears to be stale (not recently updated).",
          message: "This could indicate After Effects is not properly writing results or the MCP Bridge Auto panel isn't running.",
          lastModified: stats.mtime.toISOString(),
          originalContent: content
        });
      }
      
      return content;
    } else {
      console.error(`Result file not found at: ${tempFilePath}`);
      return JSON.stringify({ error: "No results file found. Please run a script in After Effects first." });
    }
  } catch (error) {
    console.error("Error reading results file:", error);
    return JSON.stringify({ error: `Failed to read results: ${String(error)}` });
  }
}

// Helper to wait for a fresh result produced by a specific command
async function waitForBridgeResult(expectedCommand?: string, timeoutMs: number = 5000, pollMs: number = 250): Promise<string> {
  const start = Date.now();
  const resultPath = path.join(getAETempDir(), 'ae_mcp_result.json');
  let lastSize = -1;

  while (Date.now() - start < timeoutMs) {
    if (fs.existsSync(resultPath)) {
      try {
        const content = fs.readFileSync(resultPath, 'utf8');
        if (content && content.length > 0 && content.length !== lastSize) {
          lastSize = content.length;
          try {
            const parsed = JSON.parse(content);
            if (!expectedCommand || parsed._commandExecuted === expectedCommand) {
              return content;
            }
          } catch {
            // not JSON yet; continue polling
          }
        }
      } catch {
        // transient read error; continue polling
      }
    }
    await new Promise(r => setTimeout(r, pollMs));
  }
  return JSON.stringify({ error: `Timed out waiting for bridge result${expectedCommand ? ` for command '${expectedCommand}'` : ''}.` });
}

// Helper function to write command to file
function writeCommandFile(command: string, args: Record<string, any> = {}): void {
  try {
    const commandFile = path.join(getAETempDir(), 'ae_command.json');
    const commandData = {
      command,
      args,
      timestamp: new Date().toISOString(),
      status: "pending"  // pending, running, completed, error
    };
    fs.writeFileSync(commandFile, JSON.stringify(commandData, null, 2));
    console.error(`Command "${command}" written to ${commandFile}`);
  } catch (error) {
    console.error("Error writing command file:", error);
  }
}

// Helper function to clear the results file to avoid stale cache
function clearResultsFile(): void {
  try {
    const resultFile = path.join(getAETempDir(), 'ae_mcp_result.json');
    
    // Write a placeholder message to indicate the file is being reset
    const resetData = {
      status: "waiting",
      message: "Waiting for new result from After Effects...",
      timestamp: new Date().toISOString()
    };
    
    fs.writeFileSync(resultFile, JSON.stringify(resetData, null, 2));
    console.error(`Results file cleared at ${resultFile}`);
  } catch (error) {
    console.error("Error clearing results file:", error);
  }
}

// Add a resource to expose project compositions
server.resource(
  "compositions",
  "aftereffects://compositions",
  async (uri) => {
    // Clear old results, queue the command, and wait for bridge output
    clearResultsFile();
    writeCommandFile("listCompositions", {});
    const result = await waitForBridgeResult("listCompositions", 6000, 250);

    return {
      contents: [{
        uri: uri.href,
        mimeType: "application/json",
        text: result
      }]
    };
  }
);

// Add a tool for running read-only scripts
server.tool(
  "run-script",
  "Run a read-only script in After Effects",
  {
    script: z.string().describe("Name of the predefined script to run"),
    parameters: z.record(z.string(), z.unknown()).optional().describe("Optional parameters for the script")
  },
  async ({ script, parameters = {} }) => {
    // Validate that script is safe (only allow predefined scripts)
    const allowedScripts = [
      "listCompositions", 
      "getProjectInfo", 
      "getLayerInfo", 
      "createComposition",
      "createTextLayer",
      "createShapeLayer",
      "createSolidLayer",
      "setLayerProperties",
      "setLayerKeyframe",
      "setLayerExpression",
      "applyEffect",
      "applyEffectTemplate",
      "test-animation",
      "bridgeTestEffects",
      "createCamera",
      "batchSetLayerProperties",
      "setCompositionProperties",
      "duplicateLayer",
      "deleteLayer",
      "setLayerMask",
      "getLayerEffects",
      "captureFrame",
      "createNullObject",
      "setEffectProperties",
      "removeEffect",
      "getKeyframeCurves",
      "setKeyframeCurve",
      "importFootage",
      "addItemToComp",
      "createAdvancedShapeLayer",
      "setLayerHierarchy",
      "precomposeLayers",
      "manageProjectItems",
      "setTextStyle",
      "listInstalledEffects",
      "captureFramesBatch"
    ];
    
    if (!allowedScripts.includes(script)) {
      return {
        content: [
          {
            type: "text",
            text: `Error: Script "${script}" is not allowed. Allowed scripts are: ${allowedScripts.join(", ")}`
          }
        ],
        isError: true
      };
    }

    try {
      // Clear any stale result data
      clearResultsFile();
      
      // Write command to file for After Effects to pick up
      writeCommandFile(script, parameters);
      
      return {
        content: [
          {
            type: "text",
            text: `Command to run "${script}" has been queued.\n` +
                  `Please ensure the "MCP Bridge Auto" panel is open in After Effects.\n` +
                  `Use the "get-results" tool after a few seconds to check for results.`
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error queuing command: ${String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);

// Add a tool to get the results from the last script execution
server.tool(
  "get-results",
  "Get results from the last script executed in After Effects",
  {},
  async () => {
    try {
      const result = readResultsFromTempFile();
      return {
        content: [
          {
            type: "text",
            text: result
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error getting results: ${String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);

// Add prompts for common After Effects tasks
server.prompt(
  "list-compositions",
  "List compositions in the current After Effects project",
  () => {
    return {
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: "Please list all compositions in the current After Effects project."
        }
      }]
    };
  }
);

server.prompt(
  "analyze-composition",
  {
    compositionName: z.string().describe("Name of the composition to analyze")
  },
  (args) => {
    return {
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: `Please analyze the composition named "${args.compositionName}" in the current After Effects project. Provide details about its duration, frame rate, resolution, and layers.`
        }
      }]
    };
  }
);

// Add a prompt for creating compositions
server.prompt(
  "create-composition",
  "Create a new composition with specified settings",
  () => {
    return {
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: `Please create a new composition with custom settings. You can specify parameters like name, width, height, frame rate, etc.`
        }
      }]
    };
  }
);

// Add a tool to provide help and instructions
server.tool(
  "get-help",
  "Get help on using the After Effects MCP integration",
  {},
  async () => {
    return {
      content: [
        {
          type: "text",
          text: `# After Effects MCP Integration Help

To use this integration with After Effects, follow these steps:

 1. **Install the scripts in After Effects**
   - Run \`node install-bridge.js\` with administrator privileges
   - This copies the necessary scripts to your After Effects installation

2. **Open After Effects**
   - Launch Adobe After Effects 
   - Open a project that you want to work with

3. **Open the MCP Bridge Auto panel**
   - In After Effects, go to Window > mcp-bridge-auto.jsx
   - The panel will automatically check for commands every few seconds

4. **Run scripts through MCP**
   - Use the \`run-script\` tool to queue a command
   - The Auto panel will detect and run the command automatically
   - Results will be saved to a temp file

5. **Get results through MCP**
   - After a command is executed, use the \`get-results\` tool
   - This will retrieve the results from After Effects

Available scripts:
- getProjectInfo: Information about the current project
- listCompositions: List all compositions in the project
- getLayerInfo: Information about layers in the active composition
- createComposition: Create a new composition
- createTextLayer: Create a new text layer
- createShapeLayer: Create a new shape layer
- createSolidLayer: Create a new solid layer
- setLayerProperties: Set properties for a layer
- setLayerKeyframe: Set a keyframe for a layer property
- setLayerExpression: Set an expression for a layer property
- applyEffect: Apply an effect to a layer
- applyEffectTemplate: Apply a predefined effect template to a layer
- getLayerEffects: Inspect applied effects and parameters on a layer
- captureFrame: Render a PNG snapshot of a composition frame for visual review
- getKeyframeCurves: Inspect temporal easing and spatial motion-path curves on any keyframed property
- setKeyframeCurve: Generically adjust keyframe interpolation, speed/influence handles, cubic-bezier curves, spatial tangents, and roving on any property
- importFootage: Import video, image, audio, PSD/AI, or image sequence files into the project (and optionally add to a comp)
- addItemToComp: Add an existing Project panel footage item or precomp into a composition
- createAdvancedShapeLayer: Create multi-group vector shape layers with custom Bezier paths, stroke-only outlines, dashed strokes, Trim Paths, and group transforms
- setLayerHierarchy: Configure layer parenting (with optional local transform reset), AE 2023+ arbitrary track mattes, stack ordering, motion blur, anchor point, and independent timing
- precomposeLayers: Precompose multiple layers into a nested sub-composition and organize into folders
- manageProjectItems: Create folders, move/rename/delete Project items, open comps in Viewer, and configure comp motionBlur/shutterAngle/bgColor
- setTextStyle: Style TextLayer typography (tracking, leading, stroke, justification) and animate Source Text keyframes
- listInstalledEffects: Inspect AE version/locale and query installed built-in & third-party effects (matchName + displayName)
- captureFramesBatch: Batch render multiple PNG frames of a composition at explicit timestamps or a target FPS (with optional maxWidth scaling)
- createCamera: Create a 3D camera (1-node or 2-node) with optional 3D Null Controller rig, DOF, batch 3D layer enablement, and eased camera/rig keyframes

Effect Templates:
- gaussian-blur: Simple Gaussian blur effect
- directional-blur: Motion blur in a specific direction
- color-balance: Adjust hue, lightness, and saturation
- brightness-contrast: Basic brightness and contrast adjustment
- curves: Advanced color adjustment using curves
- glow: Add a glow effect to elements
- drop-shadow: Add a customizable drop shadow
- cinematic-look: Combination of effects for a cinematic appearance
- text-pop: Effects to make text stand out (glow and shadow)

Note: The auto-running panel can be left open in After Effects to continuously listen for commands from external applications.`
        }
      ]
    };
  }
);

// Add a tool specifically for creating compositions
server.tool(
  "create-composition",
  "Create a new composition in After Effects with specified parameters",
  {
    name: z.string().describe("Name of the composition"),
    width: z.number().int().positive().describe("Width of the composition in pixels"),
    height: z.number().int().positive().describe("Height of the composition in pixels"),
    pixelAspect: z.number().positive().optional().describe("Pixel aspect ratio (default: 1.0)"),
    duration: z.number().positive().optional().describe("Duration in seconds (default: 10.0)"),
    frameRate: z.number().positive().optional().describe("Frame rate in frames per second (default: 30.0)"),
    backgroundColor: z.object({
      r: z.number().int().min(0).max(255),
      g: z.number().int().min(0).max(255),
      b: z.number().int().min(0).max(255)
    }).optional().describe("Background color of the composition (RGB values 0-255)")
  },
  async (params) => {
    try {
      // Write command to file for After Effects to pick up
      writeCommandFile("createComposition", params);
      
      return {
        content: [
          {
            type: "text",
            text: `Command to create composition "${params.name}" has been queued.\n` +
                  `Please ensure the "MCP Bridge Auto" panel is open in After Effects.\n` +
                  `Use the "get-results" tool after a few seconds to check for results.`
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error queuing composition creation: ${String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);

// --- BEGIN NEW TOOLS --- 

// Zod schema for common layer identification
const LayerIdentifierSchema = {
  compIndex: z.number().int().positive().describe("1-based index of the target composition in the project panel."),
  layerIndex: z.number().int().positive().describe("1-based index of the target layer within the composition.")
};

// Zod schema for keyframe value (more specific types might be needed depending on property)
// Using z.any() for flexibility, but can be refined (e.g., z.array(z.number()) for position/scale)
const KeyframeValueSchema = z.unknown().describe("The value for the keyframe (e.g., [x,y] for Position, [w,h] for Scale, angle for Rotation, percentage for Opacity)");

// Tool for setting a layer keyframe
server.tool(
  "setLayerKeyframe", // Corresponds to the function name in ExtendScript
  "Set a keyframe for a specific layer property at a given time.",
  {
    ...LayerIdentifierSchema, // Reuse common identifiers
    propertyName: z.string().describe("Name of the property to keyframe (e.g., 'Position', 'Scale', 'Rotation', 'Opacity')."),
    timeInSeconds: z.number().describe("The time (in seconds) for the keyframe."),
    value: KeyframeValueSchema
  },
  async (parameters) => {
    try {
      // Queue the command for After Effects
      writeCommandFile("setLayerKeyframe", parameters);
      
      return {
        content: [
          {
            type: "text",
            text: `Command to set keyframe for "${parameters.propertyName}" on layer ${parameters.layerIndex} in comp ${parameters.compIndex} has been queued.\n` +
                  `Use the "get-results" tool after a few seconds to check for confirmation.`
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error queuing setLayerKeyframe command: ${String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);

// Tool for setting a layer expression
server.tool(
  "setLayerExpression", // Corresponds to the function name in ExtendScript
  "Set or remove an expression for a specific layer property.",
  {
    ...LayerIdentifierSchema, // Reuse common identifiers
    propertyName: z.string().describe("Name of the property to apply the expression to (e.g., 'Position', 'Scale', 'Rotation', 'Opacity')."),
    expressionString: z.string().describe("The JavaScript expression string. Provide an empty string (\"\") to remove the expression.")
  },
  async (parameters) => {
    try {
      // Queue the command for After Effects
      writeCommandFile("setLayerExpression", parameters);
      
      return {
        content: [
          {
            type: "text",
            text: `Command to set expression for "${parameters.propertyName}" on layer ${parameters.layerIndex} in comp ${parameters.compIndex} has been queued.\n` +
                  `Use the "get-results" tool after a few seconds to check for confirmation.`
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error queuing setLayerExpression command: ${String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);

// --- END NEW TOOLS --- 

// --- BEGIN NEW TESTING TOOL --- 
// Add a special tool for directly testing the keyframe functionality
server.tool(
  "test-animation",
  "Test animation functionality in After Effects",
  {
    operation: z.enum(["keyframe", "expression"]).describe("The animation operation to test"),
    compIndex: z.number().int().positive().describe("Composition index (usually 1)"),
    layerIndex: z.number().int().positive().describe("Layer index (usually 1)")
  },
  async (params) => {
    try {
      // Generate a unique timestamp
      const timestamp = new Date().getTime();
      const tempFile = path.join(process.env.TEMP || process.env.TMP || os.tmpdir(), `ae_test_${timestamp}.jsx`);
      
      // Create a direct test script that doesn't rely on command files
      let scriptContent = "";
      if (params.operation === "keyframe") {
        scriptContent = `
          // Direct keyframe test script
          try {
            var comp = app.project.items[${params.compIndex}];
            var layer = comp.layers[${params.layerIndex}];
            var prop = layer.property("Transform").property("Opacity");
            var time = 1; // 1 second
            var value = 25; // 25% opacity
            
            // Set a keyframe
            prop.setValueAtTime(time, value);
            
            // Write direct result
            var resultFile = new File("${path.join(process.env.TEMP || process.env.TMP || os.tmpdir(), 'ae_test_result.txt').replace(/\\/g, '\\\\')}");
            resultFile.open("w");
            resultFile.write("SUCCESS: Added keyframe at time " + time + " with value " + value);
            resultFile.close();
            
            // Visual feedback
            alert("Test successful: Added opacity keyframe at " + time + "s with value " + value + "%");
          } catch (e) {
            var errorFile = new File("${path.join(process.env.TEMP || process.env.TMP || os.tmpdir(), 'ae_test_error.txt').replace(/\\/g, '\\\\')}");
            errorFile.open("w");
            errorFile.write("ERROR: " + e.toString());
            errorFile.close();
            
            alert("Test failed: " + e.toString());
          }
        `;
      } else if (params.operation === "expression") {
        scriptContent = `
          // Direct expression test script
          try {
            var comp = app.project.items[${params.compIndex}];
            var layer = comp.layers[${params.layerIndex}];
            var prop = layer.property("Transform").property("Position");
            var expression = "wiggle(3, 30)";
            
            // Set the expression
            prop.expression = expression;
            
            // Write direct result
            var resultFile = new File("${path.join(process.env.TEMP || process.env.TMP || os.tmpdir(), 'ae_test_result.txt').replace(/\\/g, '\\\\')}");
            resultFile.open("w");
            resultFile.write("SUCCESS: Added expression: " + expression);
            resultFile.close();
            
            // Visual feedback
            alert("Test successful: Added position expression: " + expression);
          } catch (e) {
            var errorFile = new File("${path.join(process.env.TEMP || process.env.TMP || os.tmpdir(), 'ae_test_error.txt').replace(/\\/g, '\\\\')}");
            errorFile.open("w");
            errorFile.write("ERROR: " + e.toString());
            errorFile.close();
            
            alert("Test failed: " + e.toString());
          }
        `;
      }
      
      // Write the script to a temp file
      fs.writeFileSync(tempFile, scriptContent);
      console.error(`Written test script to: ${tempFile}`);
      
      // Tell the user what to do
      return {
        content: [
          {
            type: "text",
            text: `I've created a direct test script for the ${params.operation} operation.

Please run this script manually in After Effects:
1. In After Effects, go to File > Scripts > Run Script File...
2. Navigate to: ${tempFile}
3. You should see an alert confirming the result.

This bypasses the MCP Bridge Auto panel and will directly modify the specified layer.`
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error creating test script: ${String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);
// --- END NEW TESTING TOOL --- 

// --- BEGIN NEW EFFECTS TOOLS ---

// Add a tool for applying effects to layers
server.tool(
  "apply-effect",
  "Apply an effect to a layer in After Effects",
  {
    compIndex: z.number().int().positive().describe("1-based index of the target composition in the project panel."),
    layerIndex: z.number().int().positive().describe("1-based index of the target layer within the composition."),
    effectName: z.string().optional().describe("Display name of the effect to apply (e.g., 'Gaussian Blur')."),
    effectMatchName: z.string().optional().describe("After Effects internal name for the effect (more reliable, e.g., 'ADBE Gaussian Blur 2')."),
    effectCategory: z.string().optional().describe("Optional category for filtering effects."),
    presetPath: z.string().optional().describe("Optional path to an effect preset file (.ffx)."),
    effectSettings: z.record(z.string(), z.unknown()).optional().describe("Optional parameters for the effect (e.g., { 'Blurriness': 25 }).")
  },
  async (parameters) => {
    try {
      // Queue the command for After Effects
      writeCommandFile("applyEffect", parameters);
      
      return {
        content: [
          {
            type: "text",
            text: `Command to apply effect to layer ${parameters.layerIndex} in composition ${parameters.compIndex} has been queued.\n` +
                  `Use the "get-results" tool after a few seconds to check for confirmation.`
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error queuing apply-effect command: ${String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);

// Add a tool for applying effect templates
server.tool(
  "apply-effect-template",
  "Apply a predefined effect template to a layer in After Effects",
  {
    compIndex: z.number().int().positive().describe("1-based index of the target composition in the project panel."),
    layerIndex: z.number().int().positive().describe("1-based index of the target layer within the composition."),
    templateName: z.enum([
      "gaussian-blur", 
      "directional-blur", 
      "color-balance", 
      "brightness-contrast",
      "curves",
      "glow",
      "drop-shadow",
      "cinematic-look",
      "text-pop"
    ]).describe("Name of the effect template to apply."),
    customSettings: z.record(z.string(), z.unknown()).optional().describe("Optional custom settings to override defaults.")
  },
  async (parameters) => {
    try {
      // Queue the command for After Effects
      writeCommandFile("applyEffectTemplate", parameters);
      
      return {
        content: [
          {
            type: "text",
            text: `Command to apply effect template '${parameters.templateName}' to layer ${parameters.layerIndex} in composition ${parameters.compIndex} has been queued.\n` +
                  `Use the "get-results" tool after a few seconds to check for confirmation.`
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error queuing apply-effect-template command: ${String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);

// --- END NEW EFFECTS TOOLS ---

// Add direct MCP function for applying effects
server.tool(
  "mcp_aftereffects_applyEffect",
  "Apply an effect to a layer in After Effects",
  {
    compIndex: z.number().int().positive().describe("1-based index of the target composition in the project panel."),
    layerIndex: z.number().int().positive().describe("1-based index of the target layer within the composition."),
    effectName: z.string().optional().describe("Display name of the effect to apply (e.g., 'Gaussian Blur')."),
    effectMatchName: z.string().optional().describe("After Effects internal name for the effect (more reliable, e.g., 'ADBE Gaussian Blur 2')."),
    effectSettings: z.record(z.string(), z.unknown()).optional().describe("Optional parameters for the effect (e.g., { 'Blurriness': 25 }).")
  },
  async (parameters) => {
    try {
      // Queue the command for After Effects
      writeCommandFile("applyEffect", parameters);
      
      // Wait a bit for After Effects to process the command
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Get the results
      const result = readResultsFromTempFile();
      
      return {
        content: [
          {
            type: "text",
            text: result
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error applying effect: ${String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);

// Add direct MCP function for applying effect templates
server.tool(
  "mcp_aftereffects_applyEffectTemplate",
  "Apply a predefined effect template to a layer in After Effects",
  {
    compIndex: z.number().int().positive().describe("1-based index of the target composition in the project panel."),
    layerIndex: z.number().int().positive().describe("1-based index of the target layer within the composition."),
    templateName: z.enum([
      "gaussian-blur", 
      "directional-blur", 
      "color-balance", 
      "brightness-contrast",
      "curves",
      "glow",
      "drop-shadow",
      "cinematic-look",
      "text-pop"
    ]).describe("Name of the effect template to apply."),
    customSettings: z.record(z.string(), z.unknown()).optional().describe("Optional custom settings to override defaults.")
  },
  async (parameters) => {
    try {
      // Queue the command for After Effects
      writeCommandFile("applyEffectTemplate", parameters);
      
      // Wait a bit for After Effects to process the command
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Get the results
      const result = readResultsFromTempFile();
      
      return {
        content: [
          {
            type: "text",
            text: result
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error applying effect template: ${String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);

// Update help information to include the new effects tools
server.tool(
  "mcp_aftereffects_get_effects_help",
  "Get help on using After Effects effects",
  {},
  async () => {
    return {
      content: [
        {
          type: "text",
          text: `# After Effects Effects Help

## Common Effect Match Names
These are internal names used by After Effects that can be used with the \`effectMatchName\` parameter:

### Blur & Sharpen
- Gaussian Blur: "ADBE Gaussian Blur 2"
- Camera Lens Blur: "ADBE Camera Lens Blur"
- Directional Blur: "ADBE Directional Blur"
- Radial Blur: "ADBE Radial Blur"
- Smart Blur: "ADBE Smart Blur"
- Unsharp Mask: "ADBE Unsharp Mask"

### Color Correction
- Brightness & Contrast: "ADBE Brightness & Contrast 2"
- Color Balance: "ADBE Color Balance (HLS)"
- Color Balance (RGB): "ADBE Pro Levels2"
- Curves: "ADBE CurvesCustom"
- Exposure: "ADBE Exposure2"
- Hue/Saturation: "ADBE HUE SATURATION"
- Levels: "ADBE Pro Levels2"
- Vibrance: "ADBE Vibrance"

### Stylistic
- Glow: "ADBE Glow"
- Drop Shadow: "ADBE Drop Shadow"
- Bevel Alpha: "ADBE Bevel Alpha"
- Noise: "ADBE Noise"
- Fractal Noise: "ADBE Fractal Noise"
- CC Particle World: "CC Particle World"
- CC Light Sweep: "CC Light Sweep"

## Effect Templates
The following predefined effect templates are available:

- \`gaussian-blur\`: Simple Gaussian blur effect
- \`directional-blur\`: Motion blur in a specific direction
- \`color-balance\`: Adjust hue, lightness, and saturation
- \`brightness-contrast\`: Basic brightness and contrast adjustment
- \`curves\`: Advanced color adjustment using curves
- \`glow\`: Add a glow effect to elements
- \`drop-shadow\`: Add a customizable drop shadow
- \`cinematic-look\`: Combination of effects for a cinematic appearance
- \`text-pop\`: Effects to make text stand out (glow and shadow)

## Example Usage
To apply a Gaussian blur effect:

\`\`\`json
{
  "compIndex": 1,
  "layerIndex": 1,
  "effectMatchName": "ADBE Gaussian Blur 2",
  "effectSettings": {
    "Blurriness": 25
  }
}
\`\`\`

To apply the "cinematic-look" template:

\`\`\`json
{
  "compIndex": 1,
  "layerIndex": 1,
  "templateName": "cinematic-look"
}
\`\`\`
`
        }
      ]
    };
  }
);

// Add a direct tool for our bridge test effects
server.tool(
  "run-bridge-test",
  "Run the bridge test effects script to verify communication and apply test effects",
  {},
  async () => {
    try {
      // Clear any stale result data
      clearResultsFile();
      
      // Write command to file for After Effects to pick up
      writeCommandFile("bridgeTestEffects", {});
      
      return {
        content: [
          {
            type: "text",
            text: `Bridge test effects command has been queued.\n` +
                  `Please ensure the "MCP Bridge Auto" panel is open in After Effects.\n` +
                  `Use the "get-results" tool after a few seconds to check for the test results.`
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error queuing bridge test command: ${String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);

// Helper to wait for a file (e.g., PNG snapshot) to exist and finish writing
async function waitForFileReady(filePath: string, timeoutMs: number = 15000, pollMs: number = 250): Promise<boolean> {
  const start = Date.now();
  let lastSize = -1;
  let stableCount = 0;

  while (Date.now() - start < timeoutMs) {
    if (fs.existsSync(filePath)) {
      try {
        const stats = fs.statSync(filePath);
        if (stats.size > 0) {
          if (stats.size === lastSize) {
            stableCount++;
            if (stableCount >= 1) {
              return true;
            }
          } else {
            lastSize = stats.size;
            stableCount = 0;
          }
        }
      } catch {
        // File might still be locked by After Effects
      }
    }
    await new Promise(r => setTimeout(r, pollMs));
  }
  return false;
}

// Tool to inspect effects and parameters applied to a layer
server.tool(
  "get-layer-effects",
  "Inspect all effects (built-in and third-party) and their parameters, values, keyframes, and expressions on a layer in After Effects.",
  {
    compIndex: z.number().int().positive().optional().describe("1-based index of the target composition in the project panel. Defaults to active composition."),
    compName: z.string().optional().describe("Name of the target composition. Defaults to active composition."),
    layerIndex: z.number().int().positive().optional().describe("1-based index of the target layer. Defaults to the currently selected layer."),
    layerName: z.string().optional().describe("Name of the target layer. Defaults to the currently selected layer."),
    timeInSeconds: z.number().optional().describe("Optional timestamp (in seconds) at which to sample parameter values. Defaults to current comp time."),
    effectIndex: z.number().int().positive().optional().describe("Optional 1-based effect index to inspect only a single effect."),
    nameFilter: z.string().optional().describe("Optional case-insensitive substring filter on parameter name or matchName (recommended for huge plugins like Trapcode Particular)."),
    maxParameters: z.number().int().min(0).optional().describe("Max parameters to return per effect (default: 200, 0 for unlimited)."),
    skipValues: z.boolean().optional().describe("If true, only return parameter metadata without reading .value (very fast on huge plugins)."),
    onlyModified: z.boolean().optional().describe("If true, only return parameters modified from their defaults (useful for third-party plugins with hundreds of parameters)."),
    includeKeyframes: z.boolean().optional().describe("If true (default), include keyframe times and values (up to 50 per parameter)."),
    includeNoValue: z.boolean().optional().describe("If true, also include UI group headers/dividers/buttons (PropertyValueType.NO_VALUE). Default false."),
    includeCompositingOptions: z.boolean().optional().describe("If true, include each effect's built-in Compositing Options. Default false."),
    timeoutMs: z.number().int().positive().optional().describe("Max time in milliseconds to wait for After Effects to respond (default: 10000).")
  },
  async (params) => {
    try {
      const { timeoutMs = 10000, ...scriptArgs } = params;
      clearResultsFile();
      writeCommandFile("getLayerEffects", scriptArgs);
      const result = await waitForBridgeResult("getLayerEffects", timeoutMs, 250);

      let isError = false;
      try {
        const parsed = JSON.parse(result);
        if (parsed.status === "error" || parsed.error) {
          isError = true;
        }
      } catch {
        // Return raw text if not valid JSON
      }

      return {
        content: [
          {
            type: "text",
            text: result
          }
        ],
        ...(isError ? { isError: true } : {})
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error inspecting layer effects: ${String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);

// Tool to render and return a PNG snapshot of a composition frame
server.tool(
  "capture-frame",
  "Render a PNG snapshot of a composition at a specific time (or the current playhead) and return the image for visual review.",
  {
    compIndex: z.number().int().positive().optional().describe("1-based index of the target composition in the project panel. Defaults to active composition."),
    compName: z.string().optional().describe("Name of the target composition. Defaults to active composition."),
    timeInSeconds: z.number().optional().describe("Timestamp (in seconds) to capture. Defaults to the composition's current time indicator."),
    timeoutMs: z.number().int().positive().optional().describe("Max time in milliseconds to wait for After Effects to render the frame (default: 15000).")
  },
  async (params) => {
    try {
      const { timeoutMs = 15000, ...scriptArgs } = params;
      const bridgeDir = getAETempDir();

      // Clean up older snapshot PNGs so the bridge folder stays tidy
      try {
        const existingFiles = fs.readdirSync(bridgeDir);
        for (const f of existingFiles) {
          if (f.startsWith("ae_frame_") && f.endsWith(".png")) {
            fs.unlinkSync(path.join(bridgeDir, f));
          }
        }
      } catch {
        // Non-fatal cleanup error
      }

      const fileName = `ae_frame_${Date.now()}.png`;
      const expectedPath = path.join(bridgeDir, fileName);

      clearResultsFile();
      writeCommandFile("captureFrame", { ...scriptArgs, fileName });

      const startTime = Date.now();
      const resultStr = await waitForBridgeResult("captureFrame", timeoutMs, 250);

      let parsed: any;
      try {
        parsed = JSON.parse(resultStr);
      } catch {
        return {
          content: [{ type: "text", text: `Unexpected bridge response: ${resultStr}` }],
          isError: true
        };
      }

      if (parsed.status === "error" || parsed.error) {
        return {
          content: [{ type: "text", text: resultStr }],
          isError: true
        };
      }

      const outputPath = parsed.filePath && fs.existsSync(parsed.filePath) ? parsed.filePath : expectedPath;
      const remainingMs = Math.max(2000, timeoutMs - (Date.now() - startTime));
      const ready = await waitForFileReady(outputPath, remainingMs, 250);

      if (!ready) {
        return {
          content: [
            {
              type: "text",
              text: `Timed out waiting for rendered PNG at ${outputPath}. After Effects may still be rendering heavy effects; try increasing timeoutMs.`
            }
          ],
          isError: true
        };
      }

      const pngBuffer = fs.readFileSync(outputPath);
      const base64Image = pngBuffer.toString("base64");

      return {
        content: [
          {
            type: "image",
            data: base64Image,
            mimeType: "image/png"
          },
          {
            type: "text",
            text: JSON.stringify({
              status: "success",
              composition: parsed.composition,
              timeInSeconds: parsed.timeInSeconds,
              filePath: outputPath,
              sizeBytes: pngBuffer.length
            }, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error capturing frame: ${String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);

// Tool to create a Null Object layer
server.tool(
  "create-null-object",
  "Create a Null Object layer in After Effects (commonly used as an animation/emitter controller).",
  {
    compIndex: z.number().int().positive().optional().describe("1-based composition index. Defaults to active comp."),
    compName: z.string().optional().describe("Composition name. Defaults to active comp."),
    name: z.string().optional().describe("Name for the null object layer."),
    threeDLayer: z.boolean().optional().describe("Enable 3D layer switch on the null object."),
    position: z.array(z.number()).optional().describe("Initial position [x, y] or [x, y, z]."),
    startTime: z.number().optional().describe("Start time in seconds."),
    duration: z.number().positive().optional().describe("Duration in seconds (defaults to comp duration)."),
    timeoutMs: z.number().int().positive().optional().describe("Max wait time in ms (default: 10000).")
  },
  async (params) => {
    try {
      const { timeoutMs = 10000, ...scriptArgs } = params;
      clearResultsFile();
      writeCommandFile("createNullObject", scriptArgs);
      const result = await waitForBridgeResult("createNullObject", timeoutMs, 250);
      return { content: [{ type: "text", text: result }] };
    } catch (error) {
      return { content: [{ type: "text", text: `Error creating null object: ${String(error)}` }], isError: true };
    }
  }
);

// Tool to modify parameters and/or expressions on an existing effect
server.tool(
  "set-effect-properties",
  "Modify parameter values and/or expressions on an existing effect applied to a layer.",
  {
    compIndex: z.number().int().positive().optional().describe("1-based composition index. Defaults to active comp."),
    compName: z.string().optional().describe("Composition name. Defaults to active comp."),
    layerIndex: z.number().int().positive().optional().describe("1-based layer index."),
    layerName: z.string().optional().describe("Layer name."),
    effectIndex: z.number().int().positive().optional().describe("1-based effect index (defaults to 1)."),
    effectName: z.string().optional().describe("Effect name or matchName."),
    enabled: z.boolean().optional().describe("Enable or disable the effect."),
    properties: z.record(z.string(), z.unknown()).optional().describe("Map of parameter name, matchName, or 1-based propertyIndex to value."),
    expressions: z.record(z.string(), z.string()).optional().describe("Map of parameter name, matchName, or 1-based propertyIndex to expression string."),
    timeoutMs: z.number().int().positive().optional().describe("Max wait time in ms (default: 15000).")
  },
  async (params) => {
    try {
      const { timeoutMs = 15000, ...scriptArgs } = params;
      clearResultsFile();
      writeCommandFile("setEffectProperties", scriptArgs);
      const result = await waitForBridgeResult("setEffectProperties", timeoutMs, 250);
      return { content: [{ type: "text", text: result }] };
    } catch (error) {
      return { content: [{ type: "text", text: `Error setting effect properties: ${String(error)}` }], isError: true };
    }
  }
);

// Tool to remove an effect from a layer
server.tool(
  "remove-effect",
  "Remove an effect from a layer in After Effects.",
  {
    compIndex: z.number().int().positive().optional().describe("1-based composition index. Defaults to active comp."),
    compName: z.string().optional().describe("Composition name. Defaults to active comp."),
    layerIndex: z.number().int().positive().optional().describe("1-based layer index."),
    layerName: z.string().optional().describe("Layer name."),
    effectIndex: z.number().int().positive().optional().describe("1-based effect index."),
    effectName: z.string().optional().describe("Effect name or matchName."),
    timeoutMs: z.number().int().positive().optional().describe("Max wait time in ms (default: 10000).")
  },
  async (params) => {
    try {
      const { timeoutMs = 10000, ...scriptArgs } = params;
      clearResultsFile();
      writeCommandFile("removeEffect", scriptArgs);
      const result = await waitForBridgeResult("removeEffect", timeoutMs, 250);
      return { content: [{ type: "text", text: result }] };
    } catch (error) {
      return { content: [{ type: "text", text: `Error removing effect: ${String(error)}` }], isError: true };
    }
  }
);

// Shared Zod schemas for generic keyframe curve targeting and shaping
const PropertyTargetSchema = {
  compIndex: z.number().int().positive().optional().describe("1-based composition index in project panel. Defaults to active comp."),
  compName: z.string().optional().describe("Composition name. Defaults to active comp."),
  layerIndex: z.number().int().positive().optional().describe("1-based layer index. Defaults to selected layer."),
  layerName: z.string().optional().describe("Layer name. Defaults to selected layer."),
  propertyName: z.string().optional().describe("Property display name or matchName (e.g. 'Position', 'Scale', 'Opacity', or an effect parameter name/matchName)."),
  propertyPath: z.array(z.union([z.string(), z.number().int().positive()])).optional().describe("Arbitrary property path from the layer root using names, matchNames, or 1-based indices (e.g. ['ADBE Effect Parade', 'Particular', 'tc Particular-0146'] or ['ADBE Mask Parade', 1, 'ADBE Mask Opacity'])."),
  effectIndex: z.number().int().positive().optional().describe("Optional 1-based effect index when targeting an effect parameter via propertyName."),
  effectName: z.string().optional().describe("Optional effect name or matchName when targeting an effect parameter via propertyName.")
};

const EaseHandleSchema = z.object({
  speed: z.number().optional().describe("Incoming or outgoing velocity in property units/second (e.g. 0 for smooth stop/start)."),
  influence: z.number().min(0.1).max(100).optional().describe("Bezier handle influence percentage (0.1 to 100; e.g. 33.33 = standard Easy Ease, 75-90 = snappy).")
});

const EaseSpecSchema = z.union([EaseHandleSchema, z.array(EaseHandleSchema)]);

const InterpolationTypeSchema = z.enum(["linear", "bezier", "hold"]);

const SingleKeyframeCurveFields = {
  interpolationType: InterpolationTypeSchema.optional().describe("Set both in and out interpolation type ('linear', 'bezier', or 'hold')."),
  inType: InterpolationTypeSchema.optional().describe("Incoming interpolation type ('linear', 'bezier', or 'hold')."),
  outType: InterpolationTypeSchema.optional().describe("Outgoing interpolation type ('linear', 'bezier', or 'hold')."),
  inEase: EaseSpecSchema.optional().describe("Incoming temporal ease { speed, influence } (single object broadcasts to all axes, or pass an array for per-axis control)."),
  outEase: EaseSpecSchema.optional().describe("Outgoing temporal ease { speed, influence } (single object broadcasts to all axes, or pass an array for per-axis control)."),
  inSpeed: z.number().optional().describe("Shorthand for inEase.speed."),
  inInfluence: z.number().min(0.1).max(100).optional().describe("Shorthand for inEase.influence (0.1-100)."),
  outSpeed: z.number().optional().describe("Shorthand for outEase.speed."),
  outInfluence: z.number().min(0.1).max(100).optional().describe("Shorthand for outEase.influence (0.1-100)."),
  cubicBezier: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional().describe("CSS/Flow-style [x1, y1, x2, y2] cubic-bezier curve applied to the segment from key k to k+1 (e.g. [0.16, 1, 0.3, 1] for ease-out-expo, [0.34, 1.56, 0.64, 1] for overshoot)."),
  temporalContinuous: z.boolean().optional().describe("Whether incoming and outgoing temporal velocities are linked continuously."),
  temporalAutoBezier: z.boolean().optional().describe("Whether AE automatically smooths temporal bezier handles."),
  inSpatialTangent: z.array(z.number()).optional().describe("Incoming spatial motion-path tangent vector ([x,y] or [x,y,z]) for spatial properties like Position."),
  outSpatialTangent: z.array(z.number()).optional().describe("Outgoing spatial motion-path tangent vector ([x,y] or [x,y,z]) for spatial properties like Position."),
  spatialContinuous: z.boolean().optional().describe("Whether incoming and outgoing spatial motion-path tangents are linked."),
  spatialAutoBezier: z.boolean().optional().describe("Whether AE automatically smooths spatial motion-path tangents."),
  roving: z.boolean().optional().describe("Whether this spatial keyframe roves in time for constant motion speed (valid on intermediate keys).")
};

// Tool to inspect existing keyframe curves on any property
server.tool(
  "get-keyframe-curves",
  "Inspect all keyframes on any property (Transform, Effect, Mask, Shape, Camera, etc.) including values, interpolation types, temporal speed/influence handles, and spatial tangents.",
  {
    ...PropertyTargetSchema,
    timeoutMs: z.number().int().positive().optional().describe("Max wait time in ms (default: 10000).")
  },
  async (params) => {
    try {
      const { timeoutMs = 10000, ...scriptArgs } = params;
      clearResultsFile();
      writeCommandFile("getKeyframeCurves", scriptArgs);
      const result = await waitForBridgeResult("getKeyframeCurves", timeoutMs, 250);
      return { content: [{ type: "text", text: result }] };
    } catch (error) {
      return { content: [{ type: "text", text: `Error reading keyframe curves: ${String(error)}` }], isError: true };
    }
  }
);

// Tool to generically adjust keyframe timing curves and spatial motion paths
server.tool(
  "set-keyframe-curve",
  "Generically adjust keyframe curves on any property in After Effects: interpolation types (linear/bezier/hold), exact temporal ease handles (speed & influence, per-axis or broadcast), CSS-style cubicBezier [x1,y1,x2,y2] segments, spatial motion-path tangents, continuous/auto-bezier, roving, or batch per-keyframe definitions (optionally creating/updating keyframe values at the same time).",
  {
    ...PropertyTargetSchema,
    keyIndex: z.number().int().positive().optional().describe("Single 1-based keyframe index to modify."),
    keyIndices: z.array(z.number().int().positive()).optional().describe("List of 1-based keyframe indices to modify. Omit keyIndex/keyIndices/timeInSeconds/keyframes to apply to all keyframes."),
    timeInSeconds: z.number().optional().describe("Target a single keyframe by its time in seconds."),
    ...SingleKeyframeCurveFields,
    keyframes: z.array(z.object({
      keyIndex: z.number().int().positive().optional().describe("1-based keyframe index."),
      timeInSeconds: z.number().optional().describe("Keyframe time in seconds (required if creating/updating value)."),
      value: z.unknown().optional().describe("Optional keyframe value to create or update at timeInSeconds before applying curve settings."),
      ...SingleKeyframeCurveFields
    })).optional().describe("Batch mode: apply distinct curve settings (and optional values) to multiple keyframes in a single call."),
    timeoutMs: z.number().int().positive().optional().describe("Max wait time in ms (default: 15000).")
  },
  async (params) => {
    try {
      const { timeoutMs = 15000, ...scriptArgs } = params;
      clearResultsFile();
      writeCommandFile("setKeyframeCurve", scriptArgs);
      const result = await waitForBridgeResult("setKeyframeCurve", timeoutMs, 250);
      let isError = false;
      try {
        const parsed = JSON.parse(result);
        if (parsed.status === "error" || parsed.error) isError = true;
      } catch {}
      return { content: [{ type: "text", text: result }], ...(isError ? { isError: true } : {}) };
    } catch (error) {
      return { content: [{ type: "text", text: `Error setting keyframe curve: ${String(error)}` }], isError: true };
    }
  }
);

// Shared layer placement fields for imported/existing footage items
const PlaceInCompSchema = {
  compIndex: z.number().int().positive().optional().describe("1-based composition index in project panel. Defaults to active comp."),
  compName: z.string().optional().describe("Composition name. Defaults to active comp."),
  layerName: z.string().optional().describe("Optional custom name for the created layer."),
  startTime: z.number().optional().describe("Layer start time in seconds."),
  inPoint: z.number().optional().describe("Layer in-point in seconds."),
  outPoint: z.number().optional().describe("Layer out-point in seconds."),
  duration: z.number().positive().optional().describe("Optional duration in seconds (sets outPoint = inPoint + duration)."),
  threeDLayer: z.boolean().optional().describe("Enable 3D switch on the added layer."),
  fitToComp: z.enum(["contain", "cover", "stretch"]).optional().describe("Auto-scale visual footage to the composition: 'contain' (fit inside), 'cover' (fill preserving aspect), or 'stretch'."),
  position: z.array(z.number()).optional().describe("Layer position [x, y] or [x, y, z]."),
  scale: z.array(z.number()).optional().describe("Layer scale [x, y] or [x, y, z] in percent."),
  opacity: z.number().min(0).max(100).optional().describe("Layer opacity (0-100).")
};

// Tool to import media/material files into the After Effects project
server.tool(
  "import-footage",
  "Import a local media/material file (video, image, audio, PSD/AI, or image sequence) into the After Effects project panel and optionally add it to a composition.",
  {
    filePath: z.string().describe("Absolute path to the file on disk (for image sequences, point to the first frame)."),
    importAs: z.enum(["footage", "comp", "compCroppedLayers", "project"]).optional().describe("How AE should import layered files like PSD/AI ('footage', 'comp', 'compCroppedLayers', or 'project')."),
    sequence: z.boolean().optional().describe("If true, import as an image sequence."),
    forceAlphabetical: z.boolean().optional().describe("If true with sequence=true, import files in alphabetical order ignoring gaps."),
    name: z.string().optional().describe("Optional display name for the imported item in the Project panel."),
    folderName: z.string().optional().describe("Optional Project panel folder path to place the item into (e.g. 'Assets/Video'); created automatically if missing."),
    addToComp: z.boolean().optional().describe("If true, also add the imported item as a layer in the active or specified composition."),
    ...PlaceInCompSchema,
    timeoutMs: z.number().int().positive().optional().describe("Max wait time in ms (default: 20000).")
  },
  async (params) => {
    try {
      const { timeoutMs = 20000, ...scriptArgs } = params;
      clearResultsFile();
      writeCommandFile("importFootage", scriptArgs);
      const result = await waitForBridgeResult("importFootage", timeoutMs, 250);
      let isError = false;
      try {
        const parsed = JSON.parse(result);
        if (parsed.status === "error" || parsed.error) isError = true;
      } catch {}
      return { content: [{ type: "text", text: result }], ...(isError ? { isError: true } : {}) };
    } catch (error) {
      return { content: [{ type: "text", text: `Error importing footage: ${String(error)}` }], isError: true };
    }
  }
);

// Tool to add an existing Project panel item (footage or precomp) into a composition
server.tool(
  "add-item-to-comp",
  "Add an already-imported Project panel item (footage or pre-composition) as a layer in a composition.",
  {
    itemIndex: z.number().int().positive().optional().describe("1-based index of the item in the Project panel."),
    itemId: z.number().int().positive().optional().describe("After Effects item ID (from getProjectInfo / import-footage)."),
    itemName: z.string().optional().describe("Exact name of the item in the Project panel."),
    ...PlaceInCompSchema,
    timeoutMs: z.number().int().positive().optional().describe("Max wait time in ms (default: 15000).")
  },
  async (params) => {
    try {
      const { timeoutMs = 15000, ...scriptArgs } = params;
      clearResultsFile();
      writeCommandFile("addItemToComp", scriptArgs);
      const result = await waitForBridgeResult("addItemToComp", timeoutMs, 250);
      let isError = false;
      try {
        const parsed = JSON.parse(result);
        if (parsed.status === "error" || parsed.error) isError = true;
      } catch {}
      return { content: [{ type: "text", text: result }], ...(isError ? { isError: true } : {}) };
    } catch (error) {
      return { content: [{ type: "text", text: `Error adding item to composition: ${String(error)}` }], isError: true };
    }
  }
);

// Color value schema accepted by generic vector/text/comp tools ("#RRGGBB" or [r,g,b])
const ColorValueSchema = z.union([
  z.string().describe("Hex color string, e.g. '#FF4B68'."),
  z.array(z.number()).min(3).max(4).describe("RGB array in 0..1 or 0..255 range.")
]);

// Helper to execute a bridge command and return parsed-error-aware MCP response
async function runBridgeCommand(command: string, args: Record<string, any>, timeoutMs: number = 15000) {
  clearResultsFile();
  writeCommandFile(command, args);
  const result = await waitForBridgeResult(command, timeoutMs, 250);
  let isError = false;
  try {
    const parsed = JSON.parse(result);
    if (parsed.status === "error" || parsed.error) isError = true;
  } catch {}
  return { content: [{ type: "text" as const, text: result }], ...(isError ? { isError: true } : {}) };
}

// Tool: create-advanced-shape (multi-group vector shape layer with Bezier paths, dashes, stroke-only outlines, Trim Paths)
server.tool(
  "create-advanced-shape",
  "Create a multi-group vector Shape Layer supporting rectangles, ellipses, polygons, stars, custom Bezier paths, stroke-only outlines, dashed strokes, Trim Paths, and per-group transforms.",
  {
    compIndex: z.number().int().positive().optional().describe("1-based composition index. Defaults to active comp."),
    compName: z.string().optional().describe("Composition name. Defaults to active comp."),
    name: z.string().optional().describe("Name of the shape layer."),
    groups: z.array(z.object({
      name: z.string().optional().describe("Vector group name."),
      type: z.enum(["rect", "rectangle", "ellipse", "circle", "polygon", "star", "path"]).describe("Shape primitive or custom Bezier path."),
      size: z.array(z.number()).optional().describe("Size [w, h] for rect/ellipse/polygon."),
      position: z.array(z.number()).optional().describe("Shape local position [x, y]."),
      roundness: z.number().optional().describe("Corner roundness for rect."),
      points: z.number().optional().describe("Point count for polygon/star."),
      outerRadius: z.number().optional().describe("Outer radius for polygon/star."),
      innerRadius: z.number().optional().describe("Inner radius for star."),
      vertices: z.array(z.array(z.number())).optional().describe("Path vertices [[x,y], ...] for type='path'."),
      inTangents: z.array(z.array(z.number())).optional().describe("Optional Bezier inTangents [[dx,dy], ...]."),
      outTangents: z.array(z.array(z.number())).optional().describe("Optional Bezier outTangents [[dx,dy], ...]."),
      closed: z.boolean().optional().describe("Whether path is closed (default true)."),
      fill: z.object({
        color: ColorValueSchema.optional(),
        opacity: z.number().min(0).max(100).optional()
      }).optional().describe("Optional fill (omit for stroke-only outlines)."),
      stroke: z.object({
        color: ColorValueSchema.optional(),
        width: z.number().positive(),
        opacity: z.number().min(0).max(100).optional(),
        lineCap: z.enum(["butt", "round", "projecting"]).optional(),
        lineJoin: z.enum(["miter", "round", "bevel"]).optional(),
        dashes: z.array(z.number().positive()).optional().describe("Dash/gap pattern, e.g. [12, 10]."),
        dashOffset: z.number().optional()
      }).optional().describe("Optional stroke with dash and cap/join controls."),
      trimPaths: z.object({
        start: z.number().optional(),
        end: z.number().optional(),
        offset: z.number().optional()
      }).optional().describe("Optional Trim Paths modifier."),
      transform: z.object({
        anchorPoint: z.array(z.number()).optional(),
        position: z.array(z.number()).optional(),
        scale: z.array(z.number()).optional(),
        rotation: z.number().optional(),
        skew: z.number().optional(),
        skewAxis: z.number().optional(),
        opacity: z.number().min(0).max(100).optional()
      }).optional().describe("Optional group-level transform.")
    })).min(1).describe("One or more vector shape groups."),
    anchorPoint: z.array(z.number()).optional(),
    position: z.array(z.number()).optional(),
    scale: z.array(z.number()).optional(),
    rotation: z.number().optional(),
    opacity: z.number().min(0).max(100).optional(),
    threeDLayer: z.boolean().optional(),
    motionBlur: z.boolean().optional(),
    blendMode: z.string().optional(),
    startTime: z.number().optional(),
    inPoint: z.number().optional(),
    outPoint: z.number().optional(),
    duration: z.number().positive().optional(),
    timeoutMs: z.number().int().positive().optional()
  },
  async (params) => {
    try {
      const { timeoutMs = 15000, ...scriptArgs } = params;
      return await runBridgeCommand("createAdvancedShapeLayer", scriptArgs, timeoutMs);
    } catch (error) {
      return { content: [{ type: "text", text: `Error creating advanced shape layer: ${String(error)}` }], isError: true };
    }
  }
);

// Tool: set-layer-hierarchy (parenting, AE 2023+ arbitrary track matte, stack order, motionBlur, anchorPoint, timing)
server.tool(
  "set-layer-hierarchy",
  "Configure layer parenting (with optional local transform reset), AE 2023+ arbitrary track matte layers, stack ordering, anchor point, motion blur, collapse transformations, lock/label, and independent timing.",
  {
    compIndex: z.number().int().positive().optional(),
    compName: z.string().optional(),
    layerIndex: z.number().int().positive().optional(),
    layerName: z.string().optional(),
    parentLayerIndex: z.number().int().positive().optional().describe("1-based index of parent layer."),
    parentLayerName: z.string().optional().describe("Name of parent layer."),
    clearParent: z.boolean().optional().describe("If true, unparent the layer."),
    resetLocalTransform: z.boolean().optional().describe("Reset local Position/Rotation/Scale after parenting to avoid auto-compensation."),
    localPosition: z.array(z.number()).optional(),
    localRotation: z.number().optional(),
    localScale: z.array(z.number()).optional(),
    trackMatteType: z.enum(["none", "alpha", "alphaInverted", "luma", "lumaInverted"]).optional(),
    trackMatteLayerIndex: z.number().int().positive().optional().describe("AE 2023+ arbitrary matte layer index."),
    trackMatteLayerName: z.string().optional().describe("AE 2023+ arbitrary matte layer name."),
    keepMatteVisible: z.boolean().optional().describe("Keep matte layer enabled/visible after setTrackMatte."),
    moveToBeginning: z.boolean().optional(),
    moveToEnd: z.boolean().optional(),
    moveBeforeLayerIndex: z.number().int().positive().optional(),
    moveAfterLayerIndex: z.number().int().positive().optional(),
    anchorPoint: z.array(z.number()).optional(),
    motionBlur: z.boolean().optional(),
    collapseTransformation: z.boolean().optional(),
    adjustmentLayer: z.boolean().optional(),
    guideLayer: z.boolean().optional(),
    locked: z.boolean().optional(),
    label: z.number().int().min(0).max(16).optional(),
    startTime: z.number().optional(),
    inPoint: z.number().optional(),
    outPoint: z.number().optional(),
    timeoutMs: z.number().int().positive().optional()
  },
  async (params) => {
    try {
      const { timeoutMs = 15000, ...scriptArgs } = params;
      return await runBridgeCommand("setLayerHierarchy", scriptArgs, timeoutMs);
    } catch (error) {
      return { content: [{ type: "text", text: `Error setting layer hierarchy: ${String(error)}` }], isError: true };
    }
  }
);

// Tool: precompose-layers
server.tool(
  "precompose-layers",
  "Precompose one or more layers into a nested sub-composition and optionally organize it into a Project panel folder.",
  {
    compIndex: z.number().int().positive().optional(),
    compName: z.string().optional(),
    layerIndices: z.array(z.number().int().positive()).optional().describe("1-based indices of layers to precompose."),
    layerNames: z.array(z.string()).optional().describe("Names of layers to precompose."),
    name: z.string().describe("Name of the new pre-composition."),
    moveAllAttributes: z.boolean().optional().describe("Move all attributes into the new composition (default true)."),
    folderName: z.string().optional().describe("Optional Project folder path (e.g. '02_Precomps') to place the precomp into."),
    motionBlur: z.boolean().optional(),
    shutterAngle: z.number().min(0).max(720).optional(),
    openNewComp: z.boolean().optional(),
    timeoutMs: z.number().int().positive().optional()
  },
  async (params) => {
    try {
      const { timeoutMs = 15000, ...scriptArgs } = params;
      return await runBridgeCommand("precomposeLayers", scriptArgs, timeoutMs);
    } catch (error) {
      return { content: [{ type: "text", text: `Error precomposing layers: ${String(error)}` }], isError: true };
    }
  }
);

// Tool: manage-project-items
server.tool(
  "manage-project-items",
  "Organize After Effects Project panel items and compositions: create folders, move/rename/delete items, open a composition in Viewer, or configure comp motionBlur/shutterAngle/bgColor.",
  {
    action: z.enum(["createFolder", "moveItem", "renameItem", "deleteItem", "openComp", "setCompSettings"]),
    folderPath: z.string().optional().describe("Folder path (e.g. '01_Assets/Video'). Omit on moveItem to move to project root."),
    itemIndex: z.number().int().positive().optional(),
    itemId: z.number().int().positive().optional(),
    itemName: z.string().optional(),
    newName: z.string().optional(),
    compIndex: z.number().int().positive().optional(),
    compName: z.string().optional(),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
    duration: z.number().positive().optional(),
    frameRate: z.number().positive().optional(),
    motionBlur: z.boolean().optional(),
    shutterAngle: z.number().min(0).max(720).optional(),
    shutterPhase: z.number().optional(),
    bgColor: ColorValueSchema.optional(),
    timeoutMs: z.number().int().positive().optional()
  },
  async (params) => {
    try {
      const { timeoutMs = 15000, ...scriptArgs } = params;
      return await runBridgeCommand("manageProjectItems", scriptArgs, timeoutMs);
    } catch (error) {
      return { content: [{ type: "text", text: `Error managing project items: ${String(error)}` }], isError: true };
    }
  }
);

// Tool: set-text-style
server.tool(
  "set-text-style",
  "Style an After Effects TextLayer (font, size, fill/stroke colors, tracking, leading, justification) and optionally animate Source Text keyframes over time.",
  {
    compIndex: z.number().int().positive().optional(),
    compName: z.string().optional(),
    layerIndex: z.number().int().positive().optional(),
    layerName: z.string().optional(),
    text: z.string().optional(),
    font: z.string().optional().describe("PostScript font name (e.g. 'NotoSerifJP-Regular')."),
    fontSize: z.number().positive().optional(),
    fillColor: ColorValueSchema.optional(),
    applyFill: z.boolean().optional(),
    strokeColor: ColorValueSchema.optional(),
    strokeWidth: z.number().min(0).optional(),
    applyStroke: z.boolean().optional(),
    tracking: z.number().optional(),
    leading: z.number().optional(),
    justification: z.enum(["left", "center", "right"]).optional(),
    allCaps: z.boolean().optional(),
    smallCaps: z.boolean().optional(),
    resetCharStyle: z.boolean().optional(),
    keyframes: z.array(z.object({
      timeInSeconds: z.number(),
      text: z.string().optional(),
      font: z.string().optional(),
      fontSize: z.number().positive().optional(),
      fillColor: ColorValueSchema.optional(),
      tracking: z.number().optional()
    })).optional().describe("Optional Source Text keyframes (e.g. kinetic lyrics or scramble reveals)."),
    timeoutMs: z.number().int().positive().optional()
  },
  async (params) => {
    try {
      const { timeoutMs = 15000, ...scriptArgs } = params;
      return await runBridgeCommand("setTextStyle", scriptArgs, timeoutMs);
    } catch (error) {
      return { content: [{ type: "text", text: `Error setting text style: ${String(error)}` }], isError: true };
    }
  }
);

// Tool: list-installed-effects
server.tool(
  "list-installed-effects",
  "Inspect After Effects version/locale and search installed built-in and third-party effects to discover exact internal matchNames.",
  {
    query: z.string().optional().describe("Case-insensitive substring filter matching matchName, displayName, or category."),
    thirdPartyOnly: z.boolean().optional().describe("If true, exclude built-in ADBE/CC/CS effects."),
    limit: z.number().int().min(0).optional().describe("Max effects to return (default 100, 0 for unlimited)."),
    timeoutMs: z.number().int().positive().optional()
  },
  async (params) => {
    try {
      const { timeoutMs = 10000, ...scriptArgs } = params;
      return await runBridgeCommand("listInstalledEffects", scriptArgs, timeoutMs);
    } catch (error) {
      return { content: [{ type: "text", text: `Error listing installed effects: ${String(error)}` }], isError: true };
    }
  }
);

// Tool: capture-frames-batch
server.tool(
  "capture-frames-batch",
  "Batch render multiple PNG snapshots of a composition at explicit timestamps or across a time range at a target FPS (with optional maxWidth downscaling for fast visual review).",
  {
    compIndex: z.number().int().positive().optional(),
    compName: z.string().optional(),
    times: z.array(z.number()).optional().describe("Explicit list of timestamps in seconds to capture."),
    startTime: z.number().optional().describe("Start time in seconds (when times[] is omitted)."),
    endTime: z.number().optional().describe("End time in seconds (when times[] is omitted)."),
    fps: z.number().positive().optional().describe("Sample rate in frames/second (default 2, when times[] is omitted)."),
    maxWidth: z.number().int().positive().optional().describe("Optional downscaled output width (e.g. 640) for fast batch previews."),
    outputDir: z.string().optional().describe("Optional output directory path on disk."),
    filePrefix: z.string().optional().describe("Optional filename prefix (default 'frame')."),
    timeoutMs: z.number().int().positive().optional().describe("Max wait time in ms (default: 60000).")
  },
  async (params) => {
    try {
      const { timeoutMs = 60000, ...scriptArgs } = params;
      return await runBridgeCommand("captureFramesBatch", scriptArgs, timeoutMs);
    } catch (error) {
      return { content: [{ type: "text", text: `Error capturing batch frames: ${String(error)}` }], isError: true };
    }
  }
);

// Reusable camera keyframe animation schema
const CameraKeyframesSchema = z.object({
  position: z.array(z.union([
    z.tuple([z.number(), z.array(z.number()).min(3).max(3)]),
    z.object({ timeInSeconds: z.number(), value: z.array(z.number()).min(3).max(3) })
  ])).optional().describe("3D Position keyframes: [[timeSec, [x, y, z]], ...]"),
  pointOfInterest: z.array(z.union([
    z.tuple([z.number(), z.array(z.number()).min(3).max(3)]),
    z.object({ timeInSeconds: z.number(), value: z.array(z.number()).min(3).max(3) })
  ])).optional().describe("Point of Interest keyframes (2-node camera): [[timeSec, [x, y, z]], ...]"),
  rotationX: z.array(z.union([z.tuple([z.number(), z.number()]), z.object({ timeInSeconds: z.number(), value: z.number() })])).optional(),
  rotationY: z.array(z.union([z.tuple([z.number(), z.number()]), z.object({ timeInSeconds: z.number(), value: z.number() })])).optional(),
  rotationZ: z.array(z.union([z.tuple([z.number(), z.number()]), z.object({ timeInSeconds: z.number(), value: z.number() })])).optional(),
  zoom: z.array(z.union([z.tuple([z.number(), z.number()]), z.object({ timeInSeconds: z.number(), value: z.number() })])).optional()
});

// Tool: create-camera (3D camera + optional 3D Null Controller rig + DOF + eased camera/rig animation)
server.tool(
  "create-camera",
  "Create a 3D Camera (1-node or 2-node) in After Effects, optionally paired with a 3D Null Controller rig for smooth dolly/pan/orbit/roll cinematography, Depth of Field settings, automatic 3D layer enablement, and eased camera/rig keyframes.",
  {
    compIndex: z.number().int().positive().optional().describe("1-based composition index. Defaults to active comp."),
    compName: z.string().optional().describe("Composition name. Defaults to active comp."),
    name: z.string().optional().describe("Camera layer name (default: 'Camera')."),
    oneNode: z.boolean().optional().describe("If true, creates a 1-node camera (no Point of Interest auto-orient)."),
    zoom: z.number().positive().optional().describe("Camera Zoom in pixels (default ~1777.78 for 1920w)."),
    focalLengthMm: z.number().positive().optional().describe("Alternative to zoom: 35mm-equivalent focal length in mm (e.g. 35, 50)."),
    position: z.array(z.number()).min(3).max(3).optional().describe("Initial camera [x, y, z] position (when not using Null rig)."),
    pointOfInterest: z.array(z.number()).min(3).max(3).optional().describe("Initial Point of Interest [x, y, z] (2-node camera)."),
    rotation: z.union([z.number(), z.array(z.number()).min(3).max(3)]).optional().describe("Camera rotation: Z-angle number or [rx, ry, rz]."),
    useNullController: z.boolean().optional().describe("If true, creates a 3D Null Controller at scene center and parents the camera at -zoom so moving/rotating the Null cleanly drives pan/dolly/orbit/roll."),
    rigName: z.string().optional().describe("Optional name for the 3D Null Controller."),
    rigPosition: z.array(z.number()).min(3).max(3).optional().describe("Initial 3D position [x, y, z] of the Null Controller (default comp center at Z=0)."),
    rigRotation: z.union([z.number(), z.array(z.number()).min(3).max(3)]).optional().describe("Initial rotation of the Null Controller (Z-angle or [rx, ry, rz])."),
    depthOfField: z.boolean().optional().describe("Enable Depth of Field on the camera."),
    focusDistance: z.number().positive().optional().describe("Camera focus distance in pixels."),
    aperture: z.number().min(0).optional().describe("Camera aperture in pixels."),
    blurLevel: z.number().min(0).max(1000).optional().describe("Camera blur level percentage."),
    enable3DForLayers: z.union([
      z.literal("allVisual"),
      z.array(z.union([z.number().int().positive(), z.string()]))
    ]).optional().describe("Automatically enable 3D Layer switch on 'allVisual' layers or a list of layer indices/names."),
    cameraKeyframes: CameraKeyframesSchema.optional().describe("Optional keyframes applied directly to the camera layer."),
    rigKeyframes: CameraKeyframesSchema.optional().describe("Optional keyframes applied to the 3D Null Controller (when useNullController=true)."),
    easeInfluence: z.union([z.literal(false), z.tuple([z.number().min(0.1).max(100), z.number().min(0.1).max(100)])]).optional().describe("Temporal ease [inInfluence, outInfluence] for camera/rig keyframes (default [65, 45]; pass false for linear)."),
    startTime: z.number().optional(),
    inPoint: z.number().optional(),
    outPoint: z.number().optional(),
    duration: z.number().positive().optional(),
    timeoutMs: z.number().int().positive().optional()
  },
  async (params) => {
    try {
      const { timeoutMs = 15000, ...scriptArgs } = params;
      return await runBridgeCommand("createCamera", scriptArgs, timeoutMs);
    } catch (error) {
      return { content: [{ type: "text", text: `Error creating camera: ${String(error)}` }], isError: true };
    }
  }
);

// Start the MCP server
async function main() {
  console.error("After Effects MCP Server starting...");
  console.error(`Scripts directory: ${SCRIPTS_DIR}`);
  console.error(`Temp directory: ${TEMP_DIR}`);
  
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("After Effects MCP Server running...");
}

main().catch(error => {
  console.error("Fatal error:", error);
  process.exit(1);
});
