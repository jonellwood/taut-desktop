import {test,expect} from './fixtures';
import release from '../../package.json' with {type:'json'};
test('guided feedback opens a local editable email without sending',async({page,graph})=>{
 graph.restoredSession=true;await page.goto('/');await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('navigation',{name:'Preferences categories'}).getByRole('button',{name:'Feedback',exact:true}).click();
 const feedback=page.getByRole('region',{name:'Alpha feedback',exact:true});await expect(feedback).toContainText(release.version);await expect(feedback.getByRole('button',{name:'Create feedback email'})).toBeDisabled();await feedback.getByLabel('Feedback type').selectOption('Feature request');await feedback.getByLabel('Summary', {exact:true}).fill('A useful improvement');await feedback.getByLabel('Tell us more').fill('Here is my suggestion.');await feedback.getByRole('button',{name:'Create feedback email'}).click();
 const composer=page.getByRole('region',{name:'New email composer'});
 await expect(composer).toBeVisible();
 await expect(composer.getByRole('combobox',{name:'To',exact:true})).toHaveValue('jon.ellwood@berkeleycountysc.gov');
 await expect(composer.getByLabel('Email subject')).toHaveValue('[TAUT Feature request] A useful improvement');
 await expect(composer.getByLabel('Email message')).toHaveValue(/Here is my suggestion/);
 await composer.getByLabel('Email message').fill('Edited feedback');
 await composer.getByRole('button',{name:'Review & send'}).click();
 await expect(page.getByRole('group',{name:'Review email before sending'})).toContainText('jon.ellwood@berkeleycountysc.gov');
 expect(graph.writes).toEqual([]);expect(graph.calls.filter(c=>c.command==='plugin:opener|open_url')).toEqual([]);
});
