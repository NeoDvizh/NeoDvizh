# rm -rf ./node_modules
# scp -r  ~/WebstormProjects/elysia_app root@194.87.151.11:/root/
tar czf - . \
  --exclude='.git' \
  --exclude='node_modules' \
| ssh root@194.87.151.11 'tar xzf - -C /root/deploy_elysia_app'
