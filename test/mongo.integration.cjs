const test = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const express = require('express')
const users = require('../server/routes/api/to_do_users')
const todos = require('../server/routes/api/to_do_data')

test('registers and logs in a user, then creates, reads and deletes a task', { skip: !process.env.MONGO_TEST_URI }, async () => {
  const dbName = `codex_todo_test_${process.pid}`
  await mongoose.connect(process.env.MONGO_TEST_URI, { dbName })
  const app = express()
  app.use(express.json())
  app.use('/auth', users)
  app.use('/todos', todos)
  const server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  const post = (path, body) => fetch(base + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  })
  try {
    const credentials = { email: 'test@example.com', password: 'test-password' }
    let response = await post('/auth/register', { ...credentials, name: 'Test User', password2: credentials.password })
    assert.equal(response.status, 200)
    const user = await response.json()
    response = await post('/auth/login', credentials)
    assert.equal(response.status, 200)
    assert.match((await response.json()).token, /^Bearer /)
    response = await post('/todos/', { user_id: user._id, to_do: 'Test task' })
    assert.equal(response.status, 200)
    response = await fetch(`${base}/todos/${user._id}`)
    const [task] = await response.json()
    assert.equal(task.to_do, 'Test task')
    response = await fetch(`${base}/todos/${task._id}`, { method: 'DELETE' })
    assert.equal(response.status, 200)
    response = await fetch(`${base}/todos/${user._id}`)
    assert.deepEqual(await response.json(), [])
  } finally {
    await new Promise(resolve => server.close(resolve))
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  }
})
