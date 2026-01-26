import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

export type ProjectType = 
    | 'angular' 
    | 'react' 
    | 'vue' 
    | 'next' 
    | 'python' 
    | 'go' 
    | 'rust' 
    | 'dotnet'
    | 'node'
    | 'unknown';

interface DetectionResult {
    types: ProjectType[];
    workspacePath: string | null;
}

/**
 * Detects the project type(s) of the current workspace based on marker files.
 */
export async function detectWorkspaceType(): Promise<DetectionResult> {
    const workspaceFolders = vscode.workspace.workspaceFolders;
    
    if (!workspaceFolders || workspaceFolders.length === 0) {
        return { types: ['unknown'], workspacePath: null };
    }

    const rootPath = workspaceFolders[0].uri.fsPath;
    const types: ProjectType[] = [];

    // Angular detection
    if (await fileExists(path.join(rootPath, 'angular.json'))) {
        types.push('angular');
    }

    // Check package.json for various JS frameworks
    const packageJsonPath = path.join(rootPath, 'package.json');
    if (await fileExists(packageJsonPath)) {
        try {
            const content = await fs.promises.readFile(packageJsonPath, 'utf8');
            const pkg = JSON.parse(content);
            const allDeps = { 
                ...pkg.dependencies, 
                ...pkg.devDependencies 
            };

            // React detection
            if ('react' in allDeps || 'react-dom' in allDeps) {
                types.push('react');
            }

            // Next.js detection
            if ('next' in allDeps) {
                types.push('next');
            }

            // Vue detection
            if ('vue' in allDeps) {
                types.push('vue');
            }

            // Generic Node.js project (has package.json but no specific framework)
            if (types.length === 0 || !types.some(t => ['angular', 'react', 'vue', 'next'].includes(t))) {
                types.push('node');
            }
        } catch {
            // Invalid package.json, still mark as node project
            types.push('node');
        }
    }

    // Python detection
    if (await fileExists(path.join(rootPath, 'requirements.txt')) ||
        await fileExists(path.join(rootPath, 'pyproject.toml')) ||
        await fileExists(path.join(rootPath, 'setup.py')) ||
        await fileExists(path.join(rootPath, 'Pipfile'))) {
        types.push('python');
    }

    // Go detection
    if (await fileExists(path.join(rootPath, 'go.mod'))) {
        types.push('go');
    }

    // Rust detection
    if (await fileExists(path.join(rootPath, 'Cargo.toml'))) {
        types.push('rust');
    }

    // .NET detection
    const files = await fs.promises.readdir(rootPath).catch(() => []);
    const hasDotnetProject = files.some(f => 
        f.endsWith('.csproj') || 
        f.endsWith('.fsproj') || 
        f.endsWith('.sln')
    );
    if (hasDotnetProject) {
        types.push('dotnet');
    }

    return {
        types: types.length > 0 ? types : ['unknown'],
        workspacePath: rootPath
    };
}

async function fileExists(filePath: string): Promise<boolean> {
    try {
        await fs.promises.access(filePath, fs.constants.F_OK);
        return true;
    } catch {
        return false;
    }
}
