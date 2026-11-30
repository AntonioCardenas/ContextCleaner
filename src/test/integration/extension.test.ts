import * as assert from 'assert';
import * as vscode from 'vscode';

suite('Context Cleaner extension', () => {
	test('activates and registers every contributed command', async () => {
		const ext = vscode.extensions.getExtension('yeoudev.contextcleaner');
		assert.ok(ext, 'extension is installed in the test host');
		await ext.activate();

		const contributed = (ext.packageJSON.contributes.commands as { command: string }[]).map(c => c.command);
		const registered = await vscode.commands.getCommands(true);
		for (const id of contributed) {
			assert.ok(registered.includes(id), `command not registered: ${id}`);
		}
	});
});
