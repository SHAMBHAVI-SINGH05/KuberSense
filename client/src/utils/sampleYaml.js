// Example inputs for the New scan page, so a first-time user can see what reports look like.
const WEB_APP = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web-app
  namespace: shop
spec:
  replicas: 1
  selector:
    matchLabels:
      app: web-app
  template:
    metadata:
      labels:
        app: web-app
    spec:
      containers:
        - name: web
          image: nginx:latest
          ports:
            - containerPort: 80
          env:
            - name: DB_PASSWORD
              value: changeme123
          resources:
            requests:
              cpu: 250m
              memory: 256Mi
---
apiVersion: v1
kind: Service
metadata:
  name: web-app
  namespace: shop
spec:
  selector:
    app: web-app
  ports:
    - port: 80
      targetPort: 80
`;

// Dangerous settings: full access to the node, and oversized resources.
const RISKY_WORKER = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: build-worker
  namespace: ci
spec:
  replicas: 4
  selector:
    matchLabels:
      app: build-worker
  template:
    metadata:
      labels:
        app: build-worker
    spec:
      hostNetwork: true
      containers:
        - name: worker
          image: registry.example.com/ci/worker:3.2.0
          args: ["--api-token=example-token-123", "--verbose"]
          env:
            - name: DATABASE_URL
              value: postgres://ci:example-pass@db.ci:5432/builds
          securityContext:
            privileged: true
          resources:
            requests:
              cpu: "6"
              memory: 12Gi
            limits:
              cpu: "8"
              memory: 16Gi
          volumeMounts:
            - name: docker
              mountPath: /var/run/docker.sock
      volumes:
        - name: docker
          hostPath:
            path: /var/run/docker.sock
`;

// What a healthy configuration looks like.
const HEALTHY_API = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders-api
  namespace: shop
spec:
  replicas: 3
  selector:
    matchLabels:
      app: orders-api
  template:
    metadata:
      labels:
        app: orders-api
    spec:
      securityContext:
        runAsNonRoot: true
        runAsUser: 10001
      containers:
        - name: api
          image: registry.example.com/shop/orders-api:1.8.2
          ports:
            - containerPort: 8080
          env:
            - name: DB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: orders-db
                  key: password
          securityContext:
            allowPrivilegeEscalation: false
          livenessProbe:
            httpGet:
              path: /healthz
              port: 8080
          readinessProbe:
            httpGet:
              path: /ready
              port: 8080
          resources:
            requests:
              cpu: 250m
              memory: 256Mi
            limits:
              cpu: 500m
              memory: 512Mi
`;

export const SAMPLES = [
  { title: 'Web app with common mistakes', yaml: WEB_APP },
  { title: 'Build worker with dangerous settings', yaml: RISKY_WORKER },
  { title: 'Orders API, well configured', yaml: HEALTHY_API },
];
