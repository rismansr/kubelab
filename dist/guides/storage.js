// Worked guides: Storage. Format: see guides/cluster.js.
Object.assign(lessonGuides, {
  '3-0': {
    how: [
      'A claim is a request in a namespace. A volume is the real storage, and belongs to no namespace.',
      'Leaving storageClassName out asks for the default class. An empty string asks for no class at all.',
      'With WaitForFirstConsumer the claim stays Pending until a Pod uses it, so the volume is made on the right node. That is normal, not a fault.',
      'A claim that is in use is not removed when you delete it. It waits in Terminating until the Pod is gone.'
    ],
    steps: [
      ['', 'Which class is the default, and when does it bind?', sh`kubectl get storageclass`],
      ['', 'Create the claim.', sh`kubectl apply -n lab -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data
spec:
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 1Gi
EOF`],
      ['', 'In the lab it is Pending with the reason below. The next lesson gives it a Pod.', sh`kubectl describe pvc data -n lab | tail -4`, 'WaitForFirstConsumer … waiting for first consumer to be created before binding']
    ],
    asks: [
      ['A claim was deleted by mistake, but its volume has Retain. Get the data back.', "kubectl get pv   # Released; note the class, size and mode\nkubectl patch pv NAME -p '{\"spec\":{\"claimRef\":null}}'\n# create a claim with the same class and mode, a size that fits, and volumeName: NAME"],
      ['Sort all volumes by size.', 'kubectl get pv --sort-by=.spec.capacity.storage']
    ],
    faults: [
      ['no persistent volumes available for this claim and no storage class is set', 'Static binding: no PV fits, or the class names differ.'],
      ['The PV is Released and will not bind', 'It still points to the old claim. Remove spec.claimRef: `kubectl patch pv NAME -p \'{"spec":{"claimRef":null}}\'`.'],
      ['storageClassName cannot be edited', 'Delete the claim and create it again.']
    ],
    docs: [['Persistent Volumes', 'concepts/storage/persistent-volumes/'], ['Configure a Pod to Use a PersistentVolume', 'tutorials/configuration/configure-persistent-volume-storage/']]
  },
  '3-1': {
    how: [
      'Two lists, joined by a name: volumes in the Pod says what it is, volumeMounts in the container says where it appears.',
      'emptyDir lives as long as the Pod. It survives a container restart, not a deleted Pod.',
      'hostPath is a directory of the node. The data does not follow the Pod to another node.',
      'readOnly belongs to the mount, so two containers can share a volume with different rights.'
    ],
    steps: [
      ['', 'The generated file has no volume. This is what it looks like with both parts added.', sh`cat > writer.yaml <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: writer
  namespace: lab
spec:
  containers:
  - name: writer
    image: busybox:1.36
    command: ["sleep", "86400"]
    volumeMounts:
    - name: data
      mountPath: /data
  volumes:
  - name: data
    persistentVolumeClaim:
      claimName: data
EOF
kubectl apply -f writer.yaml`],
      ['', 'The Pod is the first consumer, so the claim binds now.', sh`kubectl wait --for=condition=Ready pod/writer -n lab --timeout=120s
kubectl get pvc data -n lab`],
      ['', 'Write a file, replace the Pod, and read it again.', sh`kubectl exec writer -n lab -- sh -c 'echo kept > /data/check'
kubectl replace --force -f writer.yaml
kubectl wait --for=condition=Ready pod/writer -n lab --timeout=120s
kubectl exec writer -n lab -- cat /data/check`, 'kept']
    ],
    asks: [
      ['Mount a claim in an existing Deployment.', 'kubectl edit deploy NAME\n# spec.template.spec.volumes: the claim\n# spec.template.spec.containers[].volumeMounts: the path'],
      ['Mount one file from a ConfigMap next to existing files.', 'volumeMounts:\n- name: conf\n  mountPath: /etc/nginx/conf.d/extra.conf\n  subPath: extra.conf']
    ],
    faults: [
      ['volumeMounts[0].name: Not found', 'The names in the two lists differ.'],
      ['ContainerCreating with FailedMount', 'describe pod names the missing claim, ConfigMap, Secret or directory.'],
      ['Multi-Attach error', 'A ReadWriteOnce volume is still attached to another node. Wait for the old Pod to go.']
    ],
    docs: [['Volumes', 'concepts/storage/volumes/']]
  },
  '3-2': {
    how: [
      'provisioner names the driver. parameters are passed to it unread.',
      'reclaimPolicy (Delete by default) is copied to each new PV. volumeBindingMode decides when the PV is made.',
      'Provisioner, parameters, reclaimPolicy and volumeBindingMode cannot be changed later. Delete the class and create it again. Existing volumes are not affected.',
      'One class should be the default. With two marked, the newest is used for claims that name none.'
    ],
    steps: [
      ['', 'Take the provisioner from a class that works. Do not type it from memory.', sh`kubectl get storageclass
kubectl get storageclass -o custom-columns=NAME:.metadata.name,PROVISIONER:.provisioner`],
      ['', 'A second class with the same driver that keeps its volumes.', sh`kubectl apply -f - <<'EOF'
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: local-retain
provisioner: rancher.io/local-path
reclaimPolicy: Retain
volumeBindingMode: WaitForFirstConsumer
EOF`],
      ['', 'A claim that names it. It waits for a Pod, as the class says.', sh`kubectl apply -n lab -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: kept
spec:
  storageClassName: local-retain
  accessModes: [ReadWriteOnce]
  resources:
    requests: {storage: 128Mi}
EOF
kubectl get pvc kept -n lab`],
      ['', 'Clean up.', sh`kubectl delete pvc kept -n lab
kubectl delete storageclass local-retain`]
    ],
    asks: [
      ['Make NEW the default class and OLD not.', 'kubectl annotate sc OLD storageclass.kubernetes.io/is-default-class=false --overwrite\nkubectl annotate sc NEW storageclass.kubernetes.io/is-default-class=true --overwrite'],
      ['Keep the data of one existing volume.', "kubectl patch pv NAME -p '{\"spec\":{\"persistentVolumeReclaimPolicy\":\"Retain\"}}'"]
    ],
    faults: [
      ['updates to provisioner are forbidden', 'Recreate the class: kubectl replace --force -f sc.yaml.'],
      ['The claim stays Pending: waiting for a volume to be created', 'The provisioner name is wrong or its Pod is down.']
    ],
    docs: [['Storage Classes', 'concepts/storage/storage-classes/'], ['Change the default StorageClass', 'tasks/administer-cluster/change-default-storage-class/']]
  },
  '3-3': {
    how: [
      'A claim binds to a volume when class, access mode and size all fit. The volume may be larger than the request.',
      'volumeName in the claim picks one volume by name. The other conditions still apply.',
      'ReadWriteOnce: one node at a time. ReadWriteOncePod: one Pod. ReadOnlyMany and ReadWriteMany: many nodes, if the storage supports it.',
      'Retain leaves the volume Released with its data. It does not bind again until you clear claimRef.',
      'A hostPath volume exists on one node only. In a cluster with several nodes, tie it to that node with nodeAffinity.'
    ],
    steps: [
      ['', 'The volume, tied to w1, where the setup made the directory.', sh`kubectl apply -f - <<'EOF'
apiVersion: v1
kind: PersistentVolume
metadata:
  name: lab-pv
spec:
  capacity: {storage: 1Gi}
  accessModes: [ReadWriteOnce]
  persistentVolumeReclaimPolicy: Retain
  storageClassName: ""
  hostPath: {path: /mnt/cka-lab, type: Directory}
  nodeAffinity:
    required:
      nodeSelectorTerms:
      - matchExpressions:
        - {key: kubernetes.io/hostname, operator: In, values: [w1]}
EOF`],
      ['', 'The claim, with the same empty class.', sh`kubectl apply -n lab -f - <<'EOF'
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data-static
spec:
  volumeName: lab-pv
  storageClassName: ""
  accessModes: [ReadWriteOnce]
  resources:
    requests: {storage: 1Gi}
EOF`],
      ['', 'Both sides say Bound within seconds.', sh`kubectl get pv lab-pv
kubectl get pvc data-static -n lab`]
    ],
    asks: [
      ['Delete the claim and use the volume again.', "kubectl delete pvc data-static -n lab\nkubectl get pv lab-pv   # Released\nkubectl patch pv lab-pv -p '{\"spec\":{\"claimRef\":null}}'   # Available"],
      ['Bind statically with a named class that has no provisioner.', 'Give the PV and the claim the same storageClassName, such as manual. No StorageClass object is needed for that.']
    ],
    faults: [
      ['The claim got a new dynamic volume instead', 'storageClassName was left out, so the default class answered.'],
      ['volume "lab-pv" already bound to a different claim', 'Clear claimRef, or use another volume.'],
      ['Pod: hostPath type check failed: is not a directory', 'The directory is missing on the node where the Pod runs.']
    ],
    docs: [['Persistent Volumes', 'concepts/storage/persistent-volumes/#access-modes']]
  },
  '3-4': {
    how: [
      'Growing a claim needs allowVolumeExpansion: true in its class and a driver that can do it. You edit the claim, never the volume.',
      'Most drivers grow the file system while the Pod runs. Some finish only after a restart: the condition FileSystemResizePending says so.',
      'Shrinking below the current size is refused.',
      'A projected volume puts Secrets, ConfigMaps, the downward API and ServiceAccount tokens in one directory. All sources must be in the Pod namespace.'
    ],
    steps: [
      ['', 'May this class expand? The local-path class of the lab may not, so here you read the refusal.', sh`kubectl get storageclass -o custom-columns=NAME:.metadata.name,EXPAND:.allowVolumeExpansion
kubectl patch pvc data -n lab -p '{"spec":{"resources":{"requests":{"storage":"2Gi"}}}}'`, 'only dynamically provisioned pvc can be resized and the storageclass that provisions the pvc must support resize'],
      ['', 'Where the class allows it, the same patch works. Watch the CAPACITY column and the conditions.', sh`kubectl get pvc data -n lab
kubectl describe pvc data -n lab`],
      ['', 'The projected volume: two sources, one directory.', sh`kubectl create configmap proj-cm --from-literal=mode=lab -n lab
kubectl create secret generic proj-secret --from-literal=token=demo -n lab
kubectl apply -n lab -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata:
  name: projected
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sleep", "3600"]
    volumeMounts:
    - {name: all, mountPath: /etc/app, readOnly: true}
  volumes:
  - name: all
    projected:
      sources:
      - configMap: {name: proj-cm}
      - secret: {name: proj-secret}
EOF`],
      ['', 'Both keys are files.', sh`kubectl wait --for=condition=Ready pod/projected -n lab --timeout=60s
kubectl exec projected -n lab -- ls /etc/app`, 'mode\ntoken'],
      ['', 'Clean up.', sh`kubectl delete pod projected -n lab --grace-period=1
kubectl delete configmap proj-cm -n lab
kubectl delete secret proj-secret -n lab`]
    ],
    asks: [
      ['Allow expansion on a class.', "kubectl patch sc NAME -p '{\"allowVolumeExpansion\":true}'\n# this field can be changed on an existing class"],
      ['Mount only one key, under another file name.', 'configMap:\n  name: proj-cm\n  items:\n  - {key: mode, path: app/mode.txt}']
    ],
    faults: [
      ['field can not be less than previous value', 'A claim cannot shrink.'],
      ['The claim asks for 2Gi but CAPACITY is still 1Gi', 'Read its conditions. Recreate the Pod if it says FileSystemResizePending.']
    ],
    docs: [['Expanding Persistent Volumes Claims', 'concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims'], ['Projected Volumes', 'concepts/storage/projected-volumes/']]
  }
});
